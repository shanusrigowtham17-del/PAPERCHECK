from tempfile import TemporaryDirectory
import unittest, io
from fastapi.testclient import TestClient
import app
from PIL import Image, ImageDraw, ImageFont
from engine import Bank, embed
from pathlib import Path


class Desk(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = TemporaryDirectory()
        app.DB = Path(cls.temp.name) / "test.db"
        cls.c = TestClient(app.app, headers={"X-Desk": "1"})

    @classmethod
    def tearDownClass(cls):
        cls.c.close()
        cls.temp.cleanup()

    def test_assessment(self):
        w = dict(
            q="Why did the king face a financial crisis?",
            criteria=[dict(text="Wars left the treasury in debt.", weight=2)],
            docs="Ice is frozen water.\nWar costs depleted the treasury.",
        )
        answer = "War debts drained the treasury."
        z = self.c.post("/grade", json=dict(**w, answer=answer)).json()
        print("trial", z["result"], flush=True)
        self.assertEqual(z["result"]["items"][0]["sources"][0]["id"], 2)
        path = "/work/" + str(z["id"])
        self.assertEqual(
            self.c.post(path + "/review", json={"marks": [3]}).status_code, 422
        )
        self.c.post(path + "/review", json={"marks": [1.25], "note": "Reviewed"})
        saved = self.c.get("/work").json()[0]
        self.assertEqual(saved["final"]["marks"], [1.25])
        self.assertEqual(saved["result"], z["result"])
        pairs = self.c.post(
            "/evaluate",
            json=dict(
                **w,
                cases=[
                    dict(answer=answer, human=0, competitor=2),
                    dict(answer=answer, human=2, competitor=2),
                ],
            ),
        ).json()
        self.assertEqual(pairs["rows"][0]["grade"], pairs["rows"][1]["grade"])
        self.assertEqual(pairs["competitor"]["mae"], 1)
        self.c.post(path + "/remove")
        self.assertEqual(self.c.get("/work").json(), [])

    def test_input(self):
        self.assertEqual(self.c.post("/grade", json={}).status_code, 422)
        self.assertEqual(
            self.c.post(
                "/grade", headers={"Origin": "https://example.org"}, json={}
            ).status_code,
            403,
        )
        self.assertEqual(
            self.c.post("/extract", files={"file": ("a.png", b"bad")}).status_code, 422
        )

    def test_reversal(self):
        w = dict(
            q="How was salt separated from water?",
            criteria=[
                dict(text="The water was evaporated, leaving the salt.", weight=2)
            ],
            answer="The salt evaporated and the water stayed in the dish.",
        )
        out = self.c.post("/grade", json=w).json()["result"]
        self.assertEqual(out["score"], 0)
        self.assertTrue(out["review"])

    def test_paraphrase(self):
        w = dict(
            q="Explain two causes of the French Revolution.",
            criteria=[
                dict(
                    text="The tax burden fell disproportionately on the Third Estate.\nOrdinary people were taxed heavily while others were exempt.",
                    weight=2,
                ),
                dict(
                    text="The French state faced a financial crisis due to debt and war spending.\nThe government owed large debts because of wars.",
                    weight=2,
                ),
            ],
            answer="Common people paid heavy taxes while privileged groups enjoyed exemptions. Wars left the government deep in debt.",
        )
        self.assertEqual(self.c.post("/grade", json=w).json()["result"]["score"], 4)

    def test_duplicates(self):
        v = embed(["Hello!"])
        bank = Bank([("Q", "R", "Hello!", 2)], v)
        self.assertEqual(bank.collect("Q", "R", "hello", v[0])[1], [])

    @unittest.skipUnless(app.shutil.which("tesseract"), "No local OCR")
    def test_ocr(self):
        im = Image.new("RGB", (800, 200), "white")
        ImageDraw.Draw(im).text(
            (20, 50),
            "Water evaporates",
            fill="black",
            font=ImageFont.load_default(size=55),
        )
        buf = io.BytesIO()
        im.save(buf, format="PNG")
        d = self.c.post("/extract", files={"file": ("a.png", buf.getvalue())})
        self.assertIn("water", d.json()["text"].lower())

    def test_benchmark(self):
        r = self.c.get("/results").json()
        self.assertEqual(r["pooled"]["n"], 5835)
        self.assertEqual(sum(map(sum, r["pooled"]["confusion"])), 5835)
        self.assertEqual(r["pooled"]["previous"]["n"], 5835)
        self.assertEqual(r["pooled"]["clean"]["n"], 5809)
        self.assertEqual(
            r["pooled"]["matches"] - r["pooled"]["previous"]["matches"],
            r["pooled"]["improved"] - r["pooled"]["regressed"],
        )
        self.assertEqual(self.c.get("/audit.csv").status_code, 200)


if __name__ == "__main__":
    unittest.main(verbosity=2)
