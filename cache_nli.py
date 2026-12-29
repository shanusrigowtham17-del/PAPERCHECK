"""Compute neural features for unique text pairs. Does not read labels."""

import os, time, json, hashlib
import sys

os.environ["RAYON_NUM_THREADS"] = "1"
from concurrent.futures import ThreadPoolExecutor
from neural import model, infer, ROOT
import pyarrow.parquet as pq


def key(a, r):
    return hashlib.sha256(json.dumps([a, r]).encode()).hexdigest()


def main():
    start = time.monotonic()
    split = sys.argv[1] if len(sys.argv) > 1 else "train"
    cache = (
        ROOT
        / "cache"
        / ("nli-v2.jsonl" if split == "train" else "nli-" + split + ".jsonl")
    )
    known = (
        {json.loads(row)[0] for row in cache.read_text().splitlines()}
        if cache.exists()
        else set()
    )
    pairs = {}
    for s in [split]:
        data = pq.read_table(
            ROOT / "cache" / (s + ".parquet"),
            columns=["student_answer", "reference_answer"],
        ).to_pydict()
        for a, r in zip(*data.values()):
            pairs[key(a, r)] = (a, r)
    todo = [i for i in pairs if i not in known]
    print("Unique pairs", len(pairs), "remaining", len(todo), flush=True)
    if not todo:
        return
    model("nli")

    def run(k):
        return [k, infer("nli", [pairs[k]])[0].tolist()]

    with (
        cache.open("a") as f,
        ThreadPoolExecutor(max_workers=int(os.getenv("GG_WORKERS", "4"))) as pool,
    ):
        for i, result in enumerate(pool.map(run, todo), 1):
            f.write(json.dumps(result) + "\n")
            if i % 100 == 0:
                f.flush()
                print(i, round(time.monotonic() - start, 1), flush=True)


if __name__ == "__main__":
    main()
