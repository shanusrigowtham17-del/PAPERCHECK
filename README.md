# PAPERCHECK

**Current phase:** [Social Studies text grading demo](web/README.md) — subject classification, separate knowledge banks, dynamic retrieval, rubric and writing analysis. The original GradeGuard v2 documentation and benchmark are preserved below.

# GradeGuard 2 | Local grading and review desk

A single-user prototype for English short answers. Python 3.12 is recommended. Tested on Linux CPU. Mac and Windows launch scripts use the same code, but have not been tested on those systems. No account, API key or paid model calls.

## Launch

Unzip the archive. Open a terminal inside the GradeGuard folder and run:

    python3.12 start.py

On Windows use `py -3.12 start.py`. On macOS you can type `cd ` in Terminal, drag the extracted GradeGuard folder into Terminal, hit Return and then run the command above. Install Python 3.12 from python.org if missing. The setup creates .venv, installs dependencies and downloads roughly 700 MB of pinned model artifacts once from Hugging Face with SHA-256 checks. Reserve 3 GB disk space and use a machine with at least 8 GB RAM. Open http://127.0.0.1:8765 if the browser does not open. Leave the terminal open. Ctrl+C stops the server. Later launches reuse the environment and models. First grading loads the fitted ensemble and the local verifier. No training is required.

For a smaller installation (roughly 210 MB of models), `python3.12 start.py --core` omits local generative practice questions. If llama-cpp-python is unavailable for the platform, the launcher reports this and starts in core mode. To enable generation in that case, install a compatible llama-cpp-python wheel in .venv, run setup_models.py, then app.py with that interpreter. For images and scans install Tesseract with English data on your PATH (macOS with Homebrew: `brew install tesseract`). Typed work and PDFs with embedded text need no OCR software. Handwriting is unreliable with Tesseract. Check or replace every extracted transcript before grading. No handwriting accuracy is claimed.

## Demo in two minutes

1. Grade the history example. Inspect the sentence selected for each criterion, expand evidence, and compare the first model's estimate to the verifier. The history rubric includes teacher-supplied equivalents. Try deleting those variants to test sensitivity.
2. Load Science · Contradiction. The initial model can reward overlapping words even though the student swapped salt and water. Check the verifier decision. These are development examples, not independent evidence.
3. Add trusted notes as separate paragraphs and use Draft practice question. The generated question goes into the editable teacher feedback box. Edit before approving. A saved review preserves the AI output and the latest teacher decision separately. Print the report, export JSON or delete the record from Reviews.
4. In Evaluation inspect the base benchmark and verifier audit. Test your own human-graded answers under the question and rubric currently on the Grade tab.

## Scoring and retrieval

- Enter one affirmative, self-contained factual claim in each criterion. Add up to three teacher-approved equivalent phrasings on new lines in that box. Use a new box for each separately scored idea. Assign a positive maximum weight. Fractions of the maximum are 0, 1/2 or 1. The teacher can adjust to any mark in bounds. An empty answer is rejected.
- For a single short answer the whole submission is evidence. Multi-criterion and long answers use a top-ranked excerpt per criterion and can miss reasoning spread across sentences. The model uses lexical overlap, token alignment, semantic embeddings, clause coverage, number and polarity checks, answer ordering and similar human-graded examples from the training bank. Identical normalized answers are excluded from neighbor retrieval.
- DeBERTa estimates contradiction, support and neutrality. These are continuous features for both histogram gradient boosting and extremely randomized trees. Their averaged class probabilities are estimates. For very strong contradiction with low partial-credit probability, the decision rule denies credit. A strongly supported teacher-provided alternative can earn full credit. Overrides and ambiguous cases require teacher review.
- Five grouped folds isolate each training response and same-question duplicates from their own retrieval evidence. Each training response contributes a familiar and a no-examples feature vector. Weights are exported as arrays after checking parity against scikit-learn. No serialized executable model files are loaded.
- Retrieval blends semantic and lexical ranking with weighting for rare terms. It selects up to three note passages for inspection. The two highest ranked and one available graded example join the question, rubric and evidence in the local Qwen prompt. This is retrieval-augmented generation for practice questions. Blank or malformed output falls back to a rubric-based prompt. Retrieved notes do not award points. The text beneath each score uses templates to keep the rationale auditable. Always review sources, mistakes and generated questions.
- Data stays local after setup. Records, notes and answers are in an unencrypted SQLite file next to the app. The server binds only to loopback. Use anonymized work on a trusted computer. No multi-user authentication, cloud deployment, independent security audit or certification for real exams. Never commit the database or private evaluations. Deleting a record removes it from the desk but is not a secure erasure mechanism.

## Human evaluation

The included benchmark uses the published SciEntsBank split in nkazi/SciEntsBank. Five labels map to three: correct = 2, partially correct/incomplete = 1, contradictory, irrelevant and non-domain = 0. These are converted classes, not original numeric teacher marks. Training uses 4,969 answers; test labels are never features. All test items count, even those that should be reviewed. The app's multi-criterion behavior, OCR and generated questions are outside this benchmark.

See RESULTS.md for the measured comparison. The earlier 240-item verifier sample is superseded by a paired comparison of both versions on all published test responses. GradeGuard 1 uses its recorded class probabilities in legacy.csv and applies its original verification rule with the same local NLI model. GradeGuard 2 produces predictions before the comparison script joins test labels or prior predictions. The app and benchmark share Grader.raw, the same trained ensemble and the same final decision function for single-reference questions. Response IDs only identify rows. Repeated text pairs reuse neural outputs, but every row is counted.
 
These splits were used for reporting an earlier release and some aggregate results have been seen during development. They are not a fresh blind validation. No paid model service or commercial grading system was used. The score measures human agreement on short science responses only, not essay, handwriting, or feedback quality.

## Compare fairly

Use anonymized answers that neither model has seen. Use independent teachers and adjudicate disagreements before inspecting AI outputs. Freeze the exact same transcripts, question, scoring scheme and scale for both systems. Collect the other system's original predictions before teacher correction. In Evaluation, import UTF-8 CSV for one question per file, with header `answer,human,competitor` or `answer,human`. Quote answers containing commas or newlines. Use number scores, no percent signs. A paired comparison displays only when every row has a competitor score. The UI reports exact match and mean absolute error. Inspect errors by subject and repeat on a fresh holdout before making claims. The program does not log into other vendors or use their credits.

## Reproduce

Activate the virtual environment (`source .venv/bin/activate` or use .venv/Scripts/python on Windows). Run in order, from the project folder:

    python train_v2.py
    python evaluate.py
    python report.py
    python -m unittest -v test_app test_evaluation

To evaluate the bundled fitted model directly, skip training and run evaluate.py. The cache directory contains original Parquet splits and local NLI feature files keyed only by the two input texts. To regenerate neural outputs, move the four .jsonl files aside, then run each of the following commands before training and evaluation. This can take several minutes or more. Architecture and platform differences may cause small floating-point differences.

    python cache_nli.py train
    python cache_nli.py test-ua
    python cache_nli.py test-uq
    python cache_nli.py test-ud

For optional browser checks, install playwright into the environment, run `python -m playwright install chromium`, stop the normal server and run `python browser_test.py`. Set TEST_LLM=1 to include local question generation. Browser tests use a temporary database. For API examples see test_app.py. API POST calls require the X-Desk header set to 1.

## Sources and reuse

- SciEntsBank from Nielsen et al., distributed for SemEval-2013 Task 7 by Dzikovska et al. [Task paper](https://aclanthology.org/S13-2045/). [Hugging Face dataset by nkazi](https://huggingface.co/datasets/nkazi/SciEntsBank), revision abaadf77345c5d68b73b630131a8ae164a45f3ab, labelled [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) on that dataset card. Included splits are unchanged, with derived features, remapped labels and outputs. Confirm original terms before commercial redistribution.
- Downloaded separately from [Potion](https://huggingface.co/minishlab/potion-base-8M), [DeBERTa NLI](https://huggingface.co/Xenova/nli-deberta-v3-small) and [Qwen2.5 0.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF). Model versions and checksums are in setup_models.py. Their respective licenses apply. No IntelGrader code, assets or customer data are included.
