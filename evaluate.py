"""End-to-end text score audit. Exports final predictions on every official test item."""

from engine import Grader, verify, norm
from cache_nli import key
from train_v2 import checks
from neural import ROOT
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    cohen_kappa_score,
    confusion_matrix,
)
import pyarrow.parquet as pq
import numpy as np
import csv, json, math

SPLITS = {"test-ua": 540, "test-uq": 733, "test-ud": 4562}


def metrics(truth, pred):
    y = np.array(truth)
    p = np.array(pred)
    cm = confusion_matrix(y, p, labels=[0, 1, 2])
    return dict(
        n=len(y),
        matches=int((y == p).sum()),
        accuracy=float(accuracy_score(y, p)),
        macro_f1=float(
            f1_score(y, p, labels=[0, 1, 2], average="macro", zero_division=0)
        ),
        mae=float(np.abs(y - p).mean()),
        qwk=float(cohen_kappa_score(y, p, weights="quadratic")),
        confusion=cm.tolist(),
        recall=(cm.diagonal() / np.maximum(1, cm.sum(axis=1))).tolist(),
    )


def compare(rows):
    truth = [z["human_class"] for z in rows]
    old = np.array([z["previous"] for z in rows])
    new = np.array([z["prediction"] for z in rows])
    y = np.array(truth)
    keep = np.array([not z["overlap"] for z in rows])
    return {
        **metrics(y, new),
        "previous": metrics(y, old),
        "clean": metrics(y[keep], new[keep]),
        "improved": int(((old != y) & (new == y)).sum()),
        "regressed": int(((old == y) & (new != y)).sum()),
        "target_count": math.ceil(0.99 * len(y)),
    }


def main():
    grader = Grader()
    train_keys = {(norm(q), norm(r), norm(a)) for q, r, a, _ in grader.bank.rows}
    scored = []
    for split, n in SPLITS.items():
        source = ROOT / "cache" / (split + ".parquet")
        inputs = pq.read_table(
            source, columns=["id", "question", "reference_answer", "student_answer"]
        ).to_pylist()
        assert len(inputs) == n and len({z["id"] for z in inputs}) == n
        cache = checks(split)
        cases = []
        for z in inputs:
            q, r, a = [z[k] for k in ["question", "reference_answer", "student_answer"]]
            assert a.strip() and len(a.split()) <= 120 and len(r.splitlines()) == 1
            cases.append((q, r, a, cache[key(a, r)]))
        probs, predictions = grader.score_many(cases)
        for z, c, p, pred in zip(inputs, cases, probs, predictions, strict=True):
            q, r, a, nli = c
            scored.append(
                dict(
                    split=split,
                    response_id=z["id"],
                    prediction=pred,
                    p_incorrect=float(p[0]),
                    p_partial=float(p[1]),
                    p_correct=float(p[2]),
                    contradiction=float(nli[0]),
                    entailment=float(nli[1]),
                    neutral=float(nli[2]),
                    overlap=int((norm(q), norm(r), norm(a)) in train_keys),
                )
            )
        print("Predictions frozen for", split, n, flush=True)
    assert len(scored) == 5835
    # Freeze the entire new run before joining in original predictions and labels.
    with (ROOT / "legacy.csv").open() as f:
        base = {(z["split"], z["response_id"]): z for z in csv.DictReader(f)}
    assert len(base) == len(scored)
    labels = {
        (s, z["id"]): {0: 2, 2: 1}.get(z["label"], 0)
        for s in SPLITS
        for z in pq.read_table(
            ROOT / "cache" / (s + ".parquet"), columns=["id", "label"]
        ).to_pylist()
    }
    for z in scored:
        k = (z["split"], z["response_id"])
        prev = base[k]
        assert (
            int(prev["human_class"]) == labels[k]
            and int(prev["overlap"]) == z["overlap"]
        )
        p = np.array(
            [float(prev[i]) for i in ["p_incorrect", "p_partial", "p_correct"]]
        )
        nli = np.array(
            [z["contradiction"], z["entailment"], z["neutral"]], dtype="float32"
        )
        z["human_class"] = labels[k]
        z["previous"] = verify(p, nli)
        z["correct"] = int(z["prediction"] == labels[k])
    report = {s: compare([z for z in scored if z["split"] == s]) for s in SPLITS}
    report["pooled"] = compare(scored)
    for name, rows in [
        ("predictions", scored),
        ("audit", [z for z in scored if not z["correct"]]),
    ]:
        with (ROOT / (name + ".csv")).open("w", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=scored[0].keys())
            writer.writeheader()
            writer.writerows(rows)
    (ROOT / "results.json").write_text(json.dumps(report, indent=2))
    for s, d in report.items():
        print(s, d["matches"], d["n"], d["accuracy"], d["previous"]["accuracy"])
    print(report["pooled"])


if __name__ == "__main__":
    main()
