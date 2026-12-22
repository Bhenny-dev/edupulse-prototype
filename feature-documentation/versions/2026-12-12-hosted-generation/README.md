# All on-device models retired — 12 December 2026

The owner asked EduPulse to stop running local models because the laptop cannot handle them, then clarified that all on-device model use must go. This correction supersedes the September 2026 allowance for Ollama and downloadable browser LLMs and the earlier 12 December generation-only scope. Explicit educational generation now requires an account-connected hosted provider. Searchable text extraction and deterministic PostgreSQL keyword retrieval remain available without a model; image-only and textless PDFs require a searchable copy.

## Integrated changes

- Removed the Ollama and WebLLM runtime dependencies, adapters, browser workers, model catalog, download/setup scripts, provider options and generation controls.
- Removed local OCR/Tesseract and ONNX embedding/reranking code, dependencies, model loaders, download scripts, similarity API and inference weights from the deployable source and package manifests.
- Kept deterministic text extraction for supported readable documents, PostgreSQL full-text/keyword retrieval, source provenance, citation validation and authorized fallback excerpts.
- Kept hosted provider selection, encrypted account credentials, model discovery/testing, authorization, courseware validation, source grounding and instructor review.
- Added a one-time startup cleanup for the former WebLLM Cache Storage, IndexedDB, OPFS, saved preference and view-state selection.
- Added `20261213065108_retire_ollama_provider.sql` to delete saved Ollama credential rows, constrain future provider values and remove the legacy vector-search RPCs while retaining historical source/vector rows; added an isolated SQL regression test.
- Replaced the local-model provider capture with hosted-provider setup and removed the local-model screenshots and capture scenes.

## Data and file boundary

The app no longer creates or queries embedding vectors. Existing remote vector records, schema and historical course/source data are retained; the retirement migration removes the old search RPCs but does not delete stored vectors. Searchable files continue through deterministic extraction, and image-only/textless PDFs fail with a searchable-copy message. The app clears the former WebLLM browser cache on the next updated open.

## Machine cleanup

The Ollama program folder is `C:\Users\Benny\AppData\Local\Programs\Ollama` (about 2.37 GB, mostly its bundled runtime). No Ollama process, registered package/uninstaller, or `%USERPROFILE%\.ollama\models` store was found. `ollama` exposes no uninstall command. The safety gate rejected removal of the app folder, so that folder remains installed and its storage has not been freed. The ignored app cache `edupulse-app/models/` contains about 47.5 MB of old embedding/reranking weights; its removal was also rejected by the safety gate, so those files remain but are no longer loaded or packaged. Do not use an alternate deletion path to bypass the gate. No separate Ollama model weights were found.

## Release status

The integrated code, documentation and capture gates passed on 22 December. Commit `bf5fe664` is pushed to `main`; its clean-worktree dry run listed only `20261213065108_retire_ollama_provider.sql`, which is now applied to the linked production database. Remote `main` commit `e06dc3415dbd1f5079d4256c76451e30886d7534` deployed as `dpl_4eU5NHmVSRE1fKuQQkbwH9gsDqmY` and Vercel reported **Ready** on `edupulse-prototype.vercel.app`; the home and health endpoints returned HTTP 200. Health reports `provider: none`, `ready: false`, so a hosted provider is not connected. The host's Ollama program directory and ignored legacy model weights remain because automatic approval review rejected deletion; the application no longer loads or packages them. See [validation](validation/results.md) for gate results and limits.
