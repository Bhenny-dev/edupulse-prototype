# RAG evaluation results (generated)

Generated 2026-12-02T02:59:12.505Z by `npm run eval:rag`. Raw data: [rag-evaluation.json](rag-evaluation.json).

## Corpus and extraction

| Document | Type | Pages | Words | Quality | Passages | Sandbox | Total ms |
|---|---|---:|---:|---:|---:|---|---:|
| Algorithm (Wikipedia) (CC BY-SA 4.0) | PDF | 19 | 8,374 | 100 | 86 | isolated-worker | 18,167 |
| Control flow (Wikipedia) (CC BY-SA 4.0) | PDF | 14 | 7,394 | 100 | 65 | isolated-worker | 6,721 |
| Bloom's taxonomy (Wikipedia) (CC BY-SA 4.0) | PDF | 8 | 3,017 | 100 | 30 | isolated-worker | 2,789 |
| Data structure (Wikipedia) (CC BY-SA 4.0) | PDF | 6 | 2,345 | 100 | 22 | isolated-worker | 2,274 |
| EduPulse flow specification (Project document) | MARKDOWN | — | 1,727 | 100 | 22 | isolated-worker | 1,994 |
| EduPulse syllabus ingestion specification (Project document) | MARKDOWN | — | 6,522 | 100 | 73 | isolated-worker | 7,246 |

## Retrieval (33 answerable questions)

| Configuration | Hit@1 | Hit@3 | Hit@5 | MRR@10 | Mean latency |
|---|---:|---:|---:|---:|---:|
| keyword | 60.6% | 84.8% | 93.9% | 0.729 | 36 ms |
| vector | 66.7% | 90.9% | 93.9% | 0.790 | 36 ms |
| hybrid | 75.8% | 93.9% | 100.0% | 0.859 | 36 ms |
| hybrid+rerank | 87.9% | 97.0% | 100.0% | 0.927 | 2266 ms |

Relevance floor -9.5: keeps 97.0% of answerable questions' best relevant passage; 4 of 4 out-of-corpus questions fall below it (top logits -11.15, -10.83, -10.77, -11.1). Median reranker logit: relevant 5.45, irrelevant -8.98.

## Verifier (24 labelled claims)

| Method | Accuracy | Precision | Recall | F1 |
|---|---:|---:|---:|---:|
| semantic+lexical | 95.8% | 92.3% | 100.0% | 0.960 |
| lexical | 91.7% | 85.7% | 100.0% | 0.923 |

## End-to-end agents

Model: qwen2.5:3b (Ollama, CPU).

| Request | Task | Mode | Sources | Grounded | Citations | Revisions | Seconds |
|---|---|---|---:|---:|---:|---:|---:|
| What is the maximum number of students in one block? | general | generated | 2 | 0.0% | — | 0 | 27.4 |
| Who gets priority when a course is assigned to an instructor? | general | generated | 1 | 100.0% | 100.0% | 0 | 4.7 |
| What are the levels of the revised cognitive domain from 2001? | general | generated | 2 | 85.7% | 100.0% | 0 | 7.8 |
| If a loop checks its condition at the end, how often does the body run | general | generated | 0 | — | — | 0 | 1.3 |
| Which kind of tree is designed to retrieve strings efficiently? | general | generated | 0 | — | — | 0 | 1.4 |
| What happens to an extracted field whose confidence is under 60 percen | general | generated | 3 | 66.7% | 100.0% | 0 | 6.2 |
| Summarize what the flow specification says about syllabus approval. | summarize | generated | 3 | 100.0% | 100.0% | 0 | 7.7 |
| Compare the Algorithm article with the Data structure article: what do | compare | generated | 6 | 100.0% | 100.0% | 0 | 9.4 |
| What GPA is required for Latin honors at the college? | general | declined | 0 | — | — | 0 | 0.0 |
