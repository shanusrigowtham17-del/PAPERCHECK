# PAPERCHECK | Phase 1 Social Studies demo

Run `cd web && npm ci --omit=optional && npm run dev` and open http://127.0.0.1:4173. Text PDFs and local grading require no API key; scanned files use the OCR provider. Vercel root directory: `web`; static output: `public`. The original Science benchmark is available at /science.html. All grading and browser records stay on the user's device.

## Working text pipeline

1. **Manual subject selection:** select History, Geography or Civics explicitly. Retrieval, rubric drafts and grading use only the selected subject. No automatic classifier runs in the grading workflow; previous experiments are archived for reproducibility.
2. **Independent knowledge indexes:** 102 History, 116 Geography, 98 Civics passages. These are original factual pilot summaries with reference URLs, NOT full NCERT textbooks. The indexes implement BM25, normalized concept coverage and character matching; retrieval never crosses the selected subject. Teacher can import authorized JSON/TXT, reindex instantly, remove imported passages and export them. For authorized text PDFs, run `python scripts/ingest.py file.pdf --subject history --title "Chapter" --source "Source / edition" --license "Permission or license" --authorized --output chapter.json` then import the JSON. Scans await OCR.
3. **Rubric:** teacher-defined weighted concepts and approved equivalent wording; dynamic draft from retrieved source sentences, mandatory confirmation. Match required concept terms to response evidence, test numeric/negation conflicts, return provisional 0/half/full criterion marks and review flags. Sources ground the rubric and feedback; this is retrieval-assisted rubric grading, not an LLM-generative RAG or entailment verifier. Unmatched concepts and missing sources remain visible. No hardcoded question-to-score mappings.
4. **Writing assessment:** nine features and small logistic model trained on 760 synthetic correct/error examples. It flags common punctuation, capitalization, agreement and fragment issues, alongside sentence/paragraph/connective features. Grammar does not affect content score unless the teacher explicitly assigns language marks. All scores are provisional.
5. **Teacher workflow:** evidence inspection, bounded overrides, final approval, browser-local review queue, export and delete. Input and rubric changes invalidate confirmation.
6. **Evaluation:** upload human-labeled JSON with question, answer, subject, criteria [{text,weight}], human, optional languageWeight. Labels are not passed to the grader. Results report exact agreement and MAE over every row.

## Evidence and limitations

`npm test` tests deterministic scoring, routing, corpus isolation, live import, writing and bounds; `npm run train:social` rebuilds the two small models; `npm run eval:social` runs the smoke suite. The development fixtures are author-designed, not independent human labels. Scoring now uses normalized paraphrases, contextual subject resolution, role/action binding, directional contradiction checks and weighted evidence coverage. Historical subject-classifier experiments combined learned naïve Bayes with question-weighted topic and retrieval signals. The live workflow now requires explicit subject selection.

| Suite | Archived classifier | Exact rubric |
|---|---:|---:|
| Original baseline before improvement | 11/12 (91.67%) | 28/36 (77.78%) |
| Original retest | 12/12 | 36/36 |
| Expanded challenge, first run | 47/48 (97.92%) | 70/88 (79.55%) |
| Expanded challenge, retest | 48/48 | 86/88 (97.73%) |
| Final challenge, first run | 30/32 (93.75%) | 40/54 (74.07%) |
| Final challenge, retest | 32/32 | 54/54 |
| Combined development retests | 92/92 (100%) | 176/178 (98.88%) |

The challenge errors were inspected and used to improve the engine. Retest results are not held-out estimates; neither 95% nor 99% real-world accuracy is established. First-run report files are preserved under fixtures. Run `npm run eval:social`, `npm run eval:social:challenge`, and `npm run eval:social:final` to reproduce current results. Retrieval is 10/12 top-1, 12/12 top-4; writing classification is 12/12 on the smoke cases. A real teacher-graded Social Studies corpus with independent student/question splits is required for a trustworthy release gate. OCR and the final ML semantic verifier remain paused.

The 5,835-answer benchmark is SciEntsBank short science responses, not Social Studies. Prior baseline 62.78% exact agreement; portable science model 60.03%; local NLI 61.94%; archived-probability blend 63.34%. See /science.html, metrics.json and CSVs for those distinct results. The local NLI profile and archived blend require the prior pinned model assets to run from raw text. The cloud demo does not use them.

## Corpus and licensing

The pilot includes original factual summaries with reference links to OpenStax, Consulate General of India, Central Water Commission, Ministry of Environment, USGS and Supreme Court/Legislative Department. No NCERT pages copied. NCERT states that packaging its online textbooks into software is prohibited without permission; use appropriately licensed or teacher-owned content. Imported materials are stored in the browser and not published. Verify sources before using the demo in exams.

## Next phase

Only after validating both components on suitable independent labels, add image preprocessing / handwriting OCR and confidence-based transcription review; run the existing local ML/NLI verifier against concept-level evidence, then evaluate both on independently human-graded Social Studies answers. No API dependency.


## Curriculum catalog

Run `python scripts/build-catalog.py` to regenerate `public/knowledge/chapters.json`. The 256 chapter-level topic notes and six deeper European nationalism sections cover 36 book or part labels across classes 6–12. They supplement 54 pilot passages. Includes integrated Social Science and earlier subject-specific series, practical geography and senior Political Science under Civics. Numbers use the catalog's sequence, including continuous numbering in certain multipart series. The titles are descriptive topic labels. Editions differ and completeness has not been checked against every official table of contents. Economics-only chapters are excluded. These are short original notes, not NCERT text, licensed reproductions, or a complete marking scheme.

Use Knowledge banks to filter by class and book. Leave class unset for unassigned pilot records and older imports. Enter a class when importing an authorized chapter, or supply grade, book and chapter fields on individual JSON records. The grading desk limits evidence to the selected class when specified. The automatic draft uses the strongest eligible passage and the indicated number of marks, one point per mark. It abstains when there are fewer sentences than requested or weak overlap. Teachers should check alternate valid measures, incomplete coverage and mark allocation. Retrieval tests check catalog lookup, not comprehension or overall school accuracy.

French Revolution regression: Class 10, India and the Contemporary World II, chapter 1, collective identity. The first five of seven available points form the draft for a five-mark prompt. Additional correct measures like language reform or removing trade barriers may require teacher edits. The demonstration uses a manually transcribed answer and no OCR. Do not publish private student submissions.

## Handwriting and final verification
- Question intake requires a PDF; student answer intake requires PDF or JPEG/PNG/WebP. Selectable text is extracted locally with PDF.js. Scanned pages and photos use the same-origin `POST /api/ocr` function (OCR.space Engine 3). The browser compresses each image to JPEG under 1 MB. Extracted text is read-only; no manual transcript or confirmation is required. If extraction fails, grading is blocked. Files are limited to 15 MB and PDFs to 20 pages. Select a conventionally numbered question and the corresponding answer page range when papers contain multiple questions; otherwise use separate question PDFs. No image is saved in the repository or review history.
- This demonstration defaults to OCR.space's documented shared test key. It may be unavailable or rate-limited. For personal free-tier access, obtain a free key from https://ocr.space/ocrapi/freekey and configure `OCR_SPACE_API_KEY` as a server-only environment variable on the Vercel project (redeploy). Use only a free-plan key; the endpoint does not switch to a paid service. Free provider quotas apply. The public shared deployment has no durable per-user rate limiter or authentication; restrict access before real school deployment. Only send photos you are permitted to process with the third-party service.
- The existing portable science-trained semantic encoder and ensemble (semantic.json and model.json) are loaded client-side. Each criterion gets independent predicted marks and model confidence. Disagreements are visible and the teacher reviews them. No automatic override because cross-subject calibration is unverified. This is a learned second opinion, not the absent large DeBERTa ONNX verifier. No paid semantic API.
- `npm test` includes mocked provider contract and error cases and actual local ML inference. Mock responses do not establish OCR quality. Real scans and independent teacher markings are still required to validate end-to-end accuracy.

Verifier development retest: 81/178 model-only exact agreement versus 176/178 rubric exact; criterion disagreements on 99/178 answers. Run `node scripts/eval-verifier.mjs` to reproduce. No generalization claim is justified.
