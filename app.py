"""Single-user local grading desk. Classroom records never leave this process."""

from engine import Grader, ASSETS
from neural import ROOT
from feedback import draft
from fastapi import FastAPI, UploadFile, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field, ConfigDict, field_validator
from functools import lru_cache
from threading import Lock
from pathlib import Path
import sqlite3, json, io, shutil, subprocess, statistics, os, time
from contextlib import contextmanager

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
DB = Path(os.getenv("GRADEGUARD_DB", str(ROOT / "desk.sqlite3")))
busy = Lock()


@contextmanager
def db():
    con = sqlite3.connect(DB, timeout=15)
    try:
        with con:
            con.execute(
                "CREATE TABLE IF NOT EXISTS work (id INTEGER PRIMARY KEY, data TEXT, final TEXT)"
            )
            yield con
    finally:
        con.close()


@app.middleware("http")
async def local(request: Request, call_next):
    host = request.headers.get("host", "")
    origin = request.headers.get("origin", "")
    if host not in ["127.0.0.1:8765", "localhost:8765", "testserver"] or (
        origin and origin != "http://" + host
    ):
        return JSONResponse({"detail": "Local desk only"}, status_code=403)
    if request.method == "POST" and request.headers.get("x-desk") != "1":
        return JSONResponse({"detail": "Missing desk header"}, status_code=403)
    res = await call_next(request)
    res.headers.update(
        {
            "Cache-Control": "no-store",
            "X-Frame-Options": "DENY",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; frame-ancestors 'none'",
        }
    )
    return res


@app.get("/")
def home():
    return FileResponse(ROOT / "ui/index.html")


@app.get("/desk.js")
def script():
    return FileResponse(ROOT / "ui/desk.js")


@app.get("/style.css")
def style():
    return FileResponse(ROOT / "ui/style.css")


@app.get("/results")
def stats():
    return json.loads((ROOT / "results.json").read_text())


@app.get("/audit.csv")
def audit():
    return FileResponse(ROOT / "audit.csv", filename="audit.csv")


@app.get("/predictions.csv")
def predictions():
    return FileResponse(ROOT / "predictions.csv", filename="predictions.csv")


class Clean(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True, allow_inf_nan=False, extra="forbid"
    )


class Criterion(Clean):
    text: str = Field(min_length=2, max_length=500)
    weight: float = Field(gt=0, le=100)

    @field_validator("text")
    @classmethod
    def variants(cls, value):
        if len(value.splitlines()) > 4:
            raise ValueError("Use at most four formulations per criterion.")
        return value


class Work(Clean):
    name: str = Field(default="Anonymous", max_length=100)
    q: str = Field(min_length=3, max_length=800)
    criteria: list[Criterion] = Field(min_length=1, max_length=12)
    answer: str = Field(min_length=1, max_length=6000)
    docs: str = Field(default="", max_length=40000)


class Decision(Clean):
    marks: list[float]
    note: str = Field(max_length=4000, default="")


@lru_cache(None)
def grader():
    return Grader()


def get(work_id):
    with db() as con:
        row = con.execute(
            "SELECT data,final FROM work WHERE id=?", (work_id,)
        ).fetchone()
    if not row:
        raise HTTPException(404, "Record missing")
    return dict(id=work_id, **json.loads(row[0]), final=json.loads(row[1] or "null"))


@app.post("/grade")
def grade(w: Work):
    with busy:
        d = w.model_dump()
        d["result"] = grader().grade(w.q, d["criteria"], w.answer, w.docs)
        d["created"] = time.time()
        with db() as con:
            uid = con.execute(
                "INSERT INTO work (data) VALUES (?)", (json.dumps(d),)
            ).lastrowid
    return get(uid)


@app.get("/work")
def history():
    with db() as con:
        return [
            dict(id=i, **json.loads(s), final=json.loads(t or "null"))
            for i, s, t in con.execute("SELECT * FROM work ORDER BY id DESC")
        ]


@app.post("/work/{uid}/review")
def review(uid: int, w: Decision):
    item = get(uid)
    if len(w.marks) != len(item["criteria"]) or any(
        v < 0 or v > c["weight"] for v, c in zip(w.marks, item["criteria"])
    ):
        raise HTTPException(422, "One valid mark per criterion is required.")
    with db() as con:
        con.execute(
            "UPDATE work SET final=? WHERE id=?", (json.dumps(w.model_dump()), uid)
        )
    return get(uid)


@app.post("/work/{uid}/remove")
def remove(uid: int):
    with db() as con:
        con.execute("DELETE FROM work WHERE id=?", (uid,))
    return {"removed": uid}


@app.post("/work/{uid}/draft/{index}")
def generate(uid: int, index: int):
    item = get(uid)
    if not 0 <= index < len(item["criteria"]):
        raise HTTPException(404, "Criterion missing")
    if not (ASSETS / "qwen.gguf").exists():
        raise HTTPException(409, "Run python setup_models.py first.")
    try:
        return {"draft": draft(item["q"], item["result"]["items"][index])}
    except (ValueError, ImportError, OSError) as e:
        raise HTTPException(422, str(e))


class Case(Clean):
    answer: str = Field(min_length=1, max_length=6000)
    human: float
    competitor: float | None = None


class Batch(Clean):
    q: str = Field(min_length=3, max_length=800)
    criteria: list[Criterion] = Field(min_length=1, max_length=12)
    docs: str = Field(default="", max_length=40000)
    cases: list[Case] = Field(min_length=1, max_length=250)


@app.post("/evaluate")
def evaluate(b: Batch):
    maximum = sum(c.weight for c in b.criteria)
    if any(
        v is not None and not 0 <= v <= maximum
        for c in b.cases
        for v in [c.human, c.competitor]
    ):
        raise HTTPException(422, "Scores must be within the rubric scale.")
    rows = []
    with busy:
        for c in b.cases:
            # Human and competitor labels are kept out of all model inputs.
            result = grader().grade(
                b.q, [x.model_dump() for x in b.criteria], c.answer, b.docs
            )
            rows.append(
                dict(**c.model_dump(), grade=result["score"], review=result["review"])
            )

    def metrics(k):
        delta = [abs(z[k] - z["human"]) for z in rows]
        return dict(
            n=len(rows),
            exact=sum(d < 1e-6 for d in delta) / len(rows),
            mae=statistics.mean(delta),
        )

    return dict(
        rows=rows,
        model=metrics("grade"),
        competitor=metrics("competitor")
        if all(z["competitor"] is not None for z in rows)
        else None,
    )


def ocr(im):
    if not shutil.which("tesseract"):
        raise ValueError("Install Tesseract for OCR, or paste a transcript.")
    buf = io.BytesIO()
    im.convert("RGB").save(buf, format="PNG")
    p = subprocess.run(
        ["tesseract", "stdin", "stdout", "-l", "eng"],
        input=buf.getvalue(),
        capture_output=True,
        timeout=35,
        check=True,
    )
    return p.stdout.decode().strip()


@app.post("/extract")
def extract(file: UploadFile):
    from PIL import Image, ImageOps

    raw = file.file.read(12_000_001)
    if len(raw) > 12_000_000:
        raise HTTPException(413, "File exceeds 12 MB.")
    try:
        if raw.startswith(b"%PDF"):
            import pypdfium2 as pdf

            with busy:
                doc = pdf.PdfDocument(raw)
                if len(doc) > 12:
                    raise ValueError("Upload at most 12 pages.")
                pages = []
                for page in doc:
                    t = page.get_textpage().get_text_bounded().strip()
                    pages.append(
                        t
                        or ocr(
                            page.render(
                                scale=min(2.3, 2500 / max(page.get_size()))
                            ).to_pil()
                        )
                    )
                doc.close()
                s = "\n".join(pages)
        else:
            im = Image.open(io.BytesIO(raw))
            if im.width * im.height > 20_000_000:
                raise ValueError("Maximum 20 megapixels.")
            s = ocr(ImageOps.exif_transpose(im))
        if not s.strip():
            raise ValueError("No text found. Paste a corrected transcript.")
        return {"text": s}
    except ValueError as e:
        raise HTTPException(422, str(e))
    except Exception:
        raise HTTPException(
            422, "Could not read the document. Try a clear image or a text PDF."
        )


if __name__ == "__main__":
    import uvicorn, webbrowser, threading

    if not all(
        (ASSETS / k).is_file() for k in ["potion-model.safetensors", "nli.onnx"]
    ):
        raise SystemExit("Run python setup_models.py before starting.")
    if not os.getenv("NO_BROWSER"):
        threading.Timer(1.5, lambda: webbrowser.open("http://127.0.0.1:8765")).start()
    uvicorn.run(app, host="127.0.0.1", port=8765)
