# 4 December public-research conversation routing

Pulse now treats a request to **research about a public subject** as an explicit public-research request, instead of reporting that no accessible system content matched. A correction such as **No, not in EduPulse, in the internet** keeps the topic the user already introduced, and a short misspelled name in that thread continues it with a **Did you mean** correction.

The routing stays system-first. A short name is checked against the currently authorized directory, course and workspace records before the public fallback runs. A private question, a registered account, a student number, source-only scope, a no-web instruction and an unrelated new question do not become public research. An ordinary question that merely mentions the Internet, such as **Is Ana Ramos on the internet?** or **the internet connection settings**, is not a search request.

The deterministic resolver reads the public thread before the bounded prompt window drops the turn that introduced its topic. A clear topic change ends the thread, so an old public subject is not revived by a later short name. Only earlier user prompts establish the subject; retrieved page text never does.

[Validation and release evidence](validation/results.md)
