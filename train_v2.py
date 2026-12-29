"""Fit only from the published train file. No ID, split indicator or test label is a feature."""

from engine import ASSETS, Bank, vector, norm, embed
from cache_nli import key
from neural import ROOT
from ensemble import train, pack, Predictor
from evidence import evidence_features
import numpy as np
import json
import pyarrow.parquet as pq
from sklearn.model_selection import GroupKFold


def records(split):
    records = pq.read_table(ROOT / "cache" / (split + ".parquet")).to_pylist()
    return [
        (
            e["question"],
            e["reference_answer"],
            e["student_answer"],
            {0: 2, 2: 1}.get(e["label"], 0),
        )
        for e in records
    ]


def checks(split):
    path = (
        ROOT
        / "cache"
        / ("nli-v2.jsonl" if split == "train" else "nli-" + split + ".jsonl")
    )
    return {
        k: np.array(v, dtype="float32")
        for k, v in map(json.loads, path.read_text().splitlines())
    }


def design(rows, cache):
    # Hold each training response and any same-question duplicates outside its own bank.
    keys = [norm(q) + "|" + norm(r) + "|" + norm(a) for q, r, a, _ in rows]
    Q, R, A = [embed([t[i] for t in rows]) for i in range(3)]
    X = []
    Y = []
    for tr, va in GroupKFold(n_splits=5).split(rows, groups=keys):
        bank = Bank([rows[i] for i in tr], A[tr])
        for i in va:
            q, r, a, y = rows[i]
            v, _ = vector(q, r, a, Q[i], R[i], A[i], bank)
            extra = evidence_features(q, r, a, cache[key(a, r)])
            # Teach both unseen- and familiar-rubric paths for every answer.
            X.extend([v + extra, v[:-18] + [-1] * 18 + extra])
            Y.extend([y, y])
    return np.asarray(X), np.asarray(Y), A


def main():
    rows = records("train")
    cache = checks("train")
    selected = {key(a, r): cache[key(a, r)] for q, r, a, l in rows}
    if len(selected) != len(cache):
        # Keep only train pairs if a cache was populated by processing several splits.
        (ROOT / "cache" / "nli-v2.jsonl").write_text(
            "".join(json.dumps([k, v.tolist()]) + "\n" for k, v in selected.items())
        )
    print("Training on", len(rows), "human labels", flush=True)
    X, Y, A = design(rows, selected)
    print("Feature matrix", X.shape, flush=True)
    models = train(X, Y)
    packed = pack(models)
    runtime = Predictor(packed)
    sample = X[::12]
    for model, p in zip(models, runtime.components(sample)):
        np.testing.assert_allclose(p, model.predict_proba(sample), atol=1e-7)
    print("Array export matches sklearn", len(sample), "cases", flush=True)
    (ASSETS / "bank.json").write_text(json.dumps(rows))
    np.savez_compressed(ASSETS / "train.npz", A=A)
    np.savez_compressed(ASSETS / "ensemble.npz", **packed)


if __name__ == "__main__":
    main()
