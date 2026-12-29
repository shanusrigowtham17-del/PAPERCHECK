"""Independent row accounting, prediction parity and label isolation checks."""

import unittest
import csv, json
from engine import Grader, LABELS
from neural import ROOT
from train_v2 import records
from evaluate import SPLITS
import pyarrow.parquet as pq
import numpy as np


class Evaluation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (ROOT / "predictions.csv").open() as f:
            cls.rows = list(csv.DictReader(f))
        cls.report = json.loads((ROOT / "results.json").read_text())

    def test_accounting(self):
        self.assertEqual(len(self.rows), 5835)
        for split, n in SPLITS.items():
            cases = records(split)
            ids = pq.read_table(ROOT / "cache" / (split + ".parquet"), columns=["id"])[
                "id"
            ].to_pylist()
            subset = [z for z in self.rows if z["split"] == split]
            self.assertEqual(len(subset), n)
            self.assertEqual([z["response_id"] for z in subset], ids)
            self.assertEqual(
                [int(z["human_class"]) for z in subset], [z[-1] for z in cases]
            )
            for item in subset:
                p = np.array(
                    [float(item[k]) for k in ("p_incorrect", "p_partial", "p_correct")]
                )
                self.assertAlmostEqual(float(p.sum()), 1, places=6)
                self.assertIn(item["prediction"], {"0", "1", "2"})
                self.assertEqual(
                    int(item["correct"]), int(item["prediction"] == item["human_class"])
                )
            self.assertEqual(
                sum(int(z["correct"]) for z in subset), self.report[split]["matches"]
            )
        matches = sum(int(z["correct"]) for z in self.rows)
        self.assertEqual(matches, self.report["pooled"]["matches"])
        with (ROOT / "audit.csv").open() as f:
            self.assertEqual(
                list(csv.DictReader(f)), [z for z in self.rows if z["correct"] == "0"]
            )

    def test_live_inference_matches_heldout(self):
        # Fresh model calls, no cached NLI or offline feature vectors.
        g = Grader()
        for s in SPLITS:
            d = records(s)
            sub = [z for z in self.rows if z["split"] == s]
            for idx in [0, len(d) // 2, len(d) - 1]:
                q, r, a, _ = d[idx]
                out = g.grade(q, [dict(text=r, weight=2)], a)["items"][0]
                self.assertEqual(out["label"], LABELS[int(sub[idx]["prediction"])])
                self.assertAlmostEqual(
                    out["support"], float(sub[idx]["entailment"]), delta=0.0006
                )


if __name__ == "__main__":
    unittest.main(verbosity=2)
