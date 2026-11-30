# Pulse named-person lookup

Pulse recognizes common user and student name questions, including **Is there a user named …?** and correction turns such as **No, there is a student named …** or **No, I mean …**. The panel sends the normalized name through the existing current-account directory and faculty-record checks. A bounded interior-substring fallback lets spelling suggestions survive a one-character typo at the beginning of a name. Student numbers remain exact-only; records stay subject to the active role and Admin selected-account scope.

The missing-name reply now directs the instructor to check spelling or use the exact student number. It does not switch to Gemini, other model providers or public search. [System Manual 24](../../system-manual/24-system-first-search/README.md#find-a-registered-person) and the [shared interface walkthrough](../../system-walkthrough/02-shared-interface/README.md#named-people-and-person-follow-ups) show the desktop and phone interactions.

[Validation](validation/results.md) records native/API coverage, screenshots and release evidence.
