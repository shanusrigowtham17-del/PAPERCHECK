# GradeGuard 2 | Full scoring evaluation

Exact agreement with published human labels: **3,663 of 5,835 (62.78%)**.
The 99% threshold is 5,777 matches. Shortfall: 2,114.

| Split | n | Prior verified | New | New matches | Macro F1 |
|---|---:|---:|---:|---:|---:|
| New answers | 540 | 67.04% | 70.56% | 381 | 0.684 |
| New questions | 733 | 62.48% | 63.57% | 466 | 0.598 |
| New domains | 4562 | 59.84% | 61.73% | 2816 | 0.541 |
| Pooled | 5835 | 60.84% | 62.78% | 3663 | 0.566 |

Difference: +1.94 percentage points. 481 prior errors corrected, 368 new errors. Approximate paired 95% bootstrap interval for the change: +0.19 to +3.76 points. This resamples 195 questions with replacement 5,000 times (seed 83), keeping responses for each question together. It describes variation over this set of prompts, not commercial accuracy.
After removing 26 normalized training overlaps, agreement is 3646/5809 (62.76%). Weighted kappa on the full test is 0.517. Mean absolute class error is 0.513 on the 0–2 scale.

## Where the model disagreed

Rows are human labels. Counts show the final predicted class.

| Human | Incorrect | Partial | Correct | Prior recall | New recall |
|---|---:|---:|---:|---:|---:|
| Incorrect | 1448 | 221 | 441 | 68.34% | 68.63% |
| Partial | 372 | 317 | 585 | 18.13% | 24.88% |
| Correct | 379 | 174 | 1898 | 76.58% | 77.44% |

Every response counts once, before teacher adjustment. Both versions were evaluated on the same text, reference and three-class mapping. The previous 240-response sample had different split weights. See README.md for reproduction, eligibility and limitations. Use predictions.csv to inspect all decisions and audit.csv for all errors. No paid inference or external grading service was used.
