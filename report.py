"""Summarize paired results and uncertainty resampling whole questions."""

from pathlib import Path
import json, csv
import numpy as np
import pyarrow.parquet as pq
from collections import defaultdict

root = Path(__file__).resolve().parent
r = json.loads((root / "results.json").read_text())
d = r["pooled"]
previous = d["previous"]
groups = defaultdict(lambda: [0, 0, 0])
splits = ["test-ua", "test-uq", "test-ud"]
lookup = {
    (s, x["id"]): x["question"]
    for s in splits
    for x in pq.read_table(
        root / "cache" / (s + ".parquet"), columns=["id", "question"]
    ).to_pylist()
}
with (root / "predictions.csv").open() as f:
    for row in csv.DictReader(f):
        g = groups[lookup[row["split"], row["response_id"]]]
        g[0] += 1
        g[1] += int(row["correct"])
        g[2] += int(row["previous"] == row["human_class"])
rng = np.random.default_rng(83)
data = np.asarray(list(groups.values()))
total = np.array(
    [data[rng.integers(len(data), size=len(data))].sum(axis=0) for _ in range(5000)]
)
lo, hi = np.percentile(100 * (total[:, 1] - total[:, 2]) / total[:, 0], [2.5, 97.5])
lines = [
    "# GradeGuard 2 | Full scoring evaluation",
    "",
    f"Exact agreement with published human labels: **{d['matches']:,} of {d['n']:,} ({d['accuracy']:.2%})**.",
    f"The 99% threshold is {d['target_count']:,} matches. Shortfall: {max(0, d['target_count'] - d['matches']):,}.",
    "",
    "| Split | n | Prior verified | New | New matches | Macro F1 |",
    "|---|---:|---:|---:|---:|---:|",
]
for s, title in zip(
    splits + ["pooled"], ["New answers", "New questions", "New domains", "Pooled"]
):
    z = r[s]
    lines.append(
        f"| {title} | {z['n']} | {z['previous']['accuracy']:.2%} | {z['accuracy']:.2%} | {z['matches']} | {z['macro_f1']:.3f} |"
    )
lines += [
    "",
    f"Difference: {(d['accuracy'] - previous['accuracy']) * 100:+.2f} percentage points. {d['improved']} prior errors corrected, {d['regressed']} new errors. Approximate paired 95% bootstrap interval for the change: {lo:+.2f} to {hi:+.2f} points. This resamples {len(data)} questions with replacement 5,000 times (seed 83), keeping responses for each question together. It describes variation over this set of prompts, not commercial accuracy.",
    f"After removing {d['n'] - d['clean']['n']} normalized training overlaps, agreement is {d['clean']['matches']}/{d['clean']['n']} ({d['clean']['accuracy']:.2%}). Weighted kappa on the full test is {d['qwk']:.3f}. Mean absolute class error is {d['mae']:.3f} on the 0–2 scale.",
    "",
    "## Where the model disagreed",
    "",
    "Rows are human labels. Counts show the final predicted class.",
    "",
    "| Human | Incorrect | Partial | Correct | Prior recall | New recall |",
    "|---|---:|---:|---:|---:|---:|",
]
for i, label in enumerate(["Incorrect", "Partial", "Correct"]):
    lines.append(
        f"| {label} | "
        + " | ".join(map(str, d["confusion"][i]))
        + f" | {previous['recall'][i]:.2%} | {d['recall'][i]:.2%} |"
    )
lines += [
    "",
    "Every response counts once, before teacher adjustment. Both versions were evaluated on the same text, reference and three-class mapping. The previous 240-response sample had different split weights. See README.md for reproduction, eligibility and limitations. Use predictions.csv to inspect all decisions and audit.csv for all errors. No paid inference or external grading service was used.",
]
(root / "RESULTS.md").write_text("\n".join(lines) + "\n")
print("\n".join(lines))
