# Pulse provider connection status

Pulse answers direct provider-status questions from the signed-in account's saved connection metadata. It distinguishes a saved active model from one that has passed a generation test and directs an untested model to **Test selected model**. These checks use System Search and do not call a provider. Credentials stay server-side. [System Manual 8](../../system-manual/08-ai-connections/README.md) and the [shared interface walkthrough](../../system-walkthrough/02-shared-interface/README.md) document the visible behavior.

[Validation](validation/results.md) records implementation tests, captures and production evidence.
