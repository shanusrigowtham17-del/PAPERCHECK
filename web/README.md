# PAPERCHECK | Phase 1 Social Studies demo

Run `cd web && npm run dev` and open http://127.0.0.1:4173. No dependencies or API keys are required. Vercel root directory: `web`; static output: `public`. The original Science benchmark is available at /science.html. All grading and browser records stay on the user's device.

## Working text pipeline

1. **Classifier:** compact multinomial naïve Bayes with learned word/stem and bigram weights; four labels (History, Geography, Civics, Other). Question is weighted higher than answer. Low-information or ambiguous routing abstains. Teacher can override.
2. **Independent knowledge indexes:** 18 History, 19 Geography, 17 Civics passages. These are original factual pilot summaries with reference URLs, NOT full NCERT textbooks. The indexes implement BM25, normalized concept coverage and character matching; retrieval never crosses the selected subject. Teacher can import authorized JSON/TXT, reindex instantly, remove imported passages and export them. For authorized text PDFs, run `python scripts/ingest.py file.pdf --subject history --title "Chapter" --source "Source / edition" --license "Permission or license" --authorized --output chapter.json` then import the JSON. Scans await OCR.
3. **Rubric:** teacher-defined weighted concepts and approved equivalent wording; dynamic draft from retrieved source sentences, mandatory confirmation. Match required concept terms to response evidence, test numeric/negation conflicts, return provisional 0/half/full criterion marks and review flags. Sources ground the rubric and feedback; this is retrieval-assisted rubric grading, not an LLM-generative RAG or entailment verifier. Unmatched concepts and missing sources remain visible. No hardcoded question-to-score mappings.
4. **Writing assessment:** nine features and small logistic model trained on 760 synthetic correct/error examples. It flags common punctuation, capitalization, agreement and fragment issues, alongside sentence/paragraph/connective features. Grammar does not affect content score unless the teacher explicitly assigns language marks. All scores are provisional.
5. **Teacher workflow:** evidence inspection, bounded overrides, final approval, browser-local review queue, export and delete. Input and rubric changes invalidate confirmation.
6. **Evaluation:** upload human-labeled JSON with question, answer, subject, criteria [{text,weight}], human, optional languageWeight. Labels are not passed to the grader. Results report exact agreement and MAE over every row.

## Evidence and limitations

`npm test` tests deterministic scoring, routing, corpus isolation, live import, writing and bounds; `npm run train:social` rebuilds the two small models; `npm run eval:social` runs the smoke suite. The 12 routing questions, 12 retrieval queries, 36 rubric cases and 12 writing cases are author-designed development tests—not independent human labels. Observed routing 11/12, retrieval top-1 10/12 and top-4 12/12, rubric marks 28/36, writing 12/12. All results are exposed in social-metrics.json. These small tests cannot support a 99% claim. Real school answers with independent teacher markings and class/board coverage are required. No production evaluation, OCR or final semantic verifier yet, per requested phase order.

The 5,835-answer benchmark is SciEntsBank short science responses, not Social Studies. Prior baseline 62.78% exact agreement; portable science model 60.03%; local NLI 61.94%; archived-probability blend 63.34%. See /science.html, metrics.json and CSVs for those distinct results. The local NLI profile and archived blend require the prior pinned model assets to run from raw text. The cloud demo does not use them.

## Corpus and licensing

The pilot includes original factual summaries with reference links to OpenStax, Consulate General of India, Central Water Commission, Ministry of Environment, USGS and Supreme Court/Legislative Department. No NCERT pages copied. NCERT states that packaging its online textbooks into software is prohibited without permission; use appropriately licensed or teacher-owned content. Imported materials are stored in the browser and not published. Verify sources before using the demo in exams.

## Next phase

Add image preprocessing / handwriting OCR and confidence-based transcription review; run the existing local ML/NLI verifier against concept-level evidence, then evaluate both on independently human-graded Social Studies answers. No API dependency.
