# 24 - System-first search and trusted public research

Pulse searches accessible EduPulse records and content by default. Internet suggestions require an explicit web/online search request. The System Search agent uses keyword matching, spelling tolerance and quoted evidence. It does not call an AI model for ordinary lookups, even when a provider is connected. Only explicit educational drafting/revision uses the connected hosted generation model. Detailed application explanations remain on the system-search path; a miss does not invoke a model.

## Find a registered person

For your own account, ask **do you know me?**, **who am I?**, **what is my username?** or **kilala mo ba ako?**. Pulse uses the verified session to show your name, username, role and the work available to that role. It does not use Internet suggestions or a model for these questions. A signed-out visitor gets a sign-in explanation. In a System Admin support view, the answer distinguishes the signed-in admin from the selected person's username and role; explicit Admin learner actions retain separate Admin attribution and cannot replace independent student work.

![Verified sample account username and instructor role](09-verified-self-account.png)

![The same self-account question understood on a phone](10-mobile-self-account.png)

Ask a name question such as **Is there a user named Bhenny?**, **Is there a student called Bhenny?** or **Do you know alexandra benlro d. sample?**. If you clarify with **No, there is a student named Bhenny**, **No, I mean Bhenny** or **The student's name is Bhenny**, Pulse searches the corrected name directly. Initials, punctuation, partial names and small spelling mistakes can match authorized directory candidates, including a changed first letter. A single sufficiently close candidate starts with **Did you mean** and shows the recorded profile with its citation. Multiple matches stay a list; this never selects an account, changes enrollment or establishes that similarly named Internet people are the same person. Student numbers require exact matches and are never autocorrected.

![Synthetic profile suggestion with the recorded name and student number](01-profile-suggestion.png)

![A user-name question and follow-up correction resolve the same synthetic student record](11-name-question-correction.png)

Only the current account's permitted directory, course and faculty records are available. Student sessions retain their own-profile boundaries. Failed record reads are reported as unavailable, rather than no records. Candidate searches are bounded; refine a common name or use its exact student number. Admin support continues to use the selected person's academic permissions and the admin's own private library.

## Keep the person in follow-up questions

After a recorded person answer, ask **Do you know him on fb?** or **kilala mo ba siya sa fb?**. Pulse resolves the person from the recent conversation and reads the currently authorized record again. It does not search the letters ?FB? as a separate subject. Missing or multiple possible people require a name or student number. A clear new question such as **What is photosynthesis?** starts its own topic.

![English follow-up keeps the sample registered person and distinguishes an unverified Facebook identity](07-person-follow-up.png)

The answer identifies the same recorded name and says when no verified Facebook link is available. **Search Facebook for ALEXANDRA BENLOR DAYSA SAMPLE** is a manual search link using only the name, not a discovered or verified account. Pulse does not attach unrelated public images or assign a groundedness percentage to that public identity. These lookups still need no model key.

![Filipino follow-up with the same recorded subject and readable search link on a phone](08-mobile-person-follow-up.png)

![A corrected name remains a direct student lookup in the phone chat panel](12-mobile-name-question-correction.png)

Private history is a search hint, not access evidence. A completed account switch resets its private conversation context. Retained follow-ups remain subject to current record access, and unavailable records do not become Internet identity claims. Inline answer links and emphasis use the existing safe Markdown renderer; citation numbers retain their source buttons.

## Ask for help without connecting a provider

Ask a workflow or content question. Product guidance, saved syllabi and materials, accessible course outlines and released learning materials, attachments and indexed private-library passages can supply quoted answers. Simple searches show **System search · No AI credits used**. If the accessible system content does not answer the question, Pulse offers refinement guidance. It does not silently use general-knowledge generation or public research. Private-record failures and document-only requests never become invented model answers. No record is edited by searching. Informational questions such as **How do I create a syllabus?** stay on the read-only answer path; explicit generation and editing commands retain their preview/confirmation controls.

![Spelling-tolerant publishing help without a connected provider](02-keyless-help.png)

System citation numbers open **Source reference**. An indexed citation checks the saved passage and original-file access directly. A retained original opens in a full-page reader at the matching words; a scanned page with no matching text layer opens at its recorded page when available. An index entry with no retained original shows a short excerpt and the file's availability. Authorized EduPulse records offer their own page link. Explicit selected-file and document-only questions stay scoped to their sources. [Instructor source verification](../44-instructor-course-workspace/README.md#verify-the-sources-of-a-generated-draft).

![Course-loading guidance and the Open Course button in Pulse](14-course-loading-guidance.png)
![Retained sample PDF with a cited passage highlighted on page 3](15-original-cited-pdf.png)
![Retained sample PDF and fixed download control on a phone](16-mobile-original-cited-pdf.png)

## Read public research citations

Ask explicitly to **search online**, **search the web**, **research about Albert Einstein** or browse the Internet when that is the intended task. A related follow-up in the same conversation can reuse the topic from that earlier user prompt, including short corrections such as **No, not in EduPulse, in the internet**. Pulse compacts the session to relevant exchanges and drops unrelated turns. A short misspelled name in a public-research thread is still checked against the currently authorized records first; only when no record matches does it continue the earlier public topic with a **Did you mean** correction. A clear new question starts its own topic, so an old subject is never revived after a topic change. Provider search citations are limited to HTTPS academic, government, research and selected reference domains. Without provider web search, Pulse uses readable scholarly abstracts indexed by OpenAlex. Wikipedia, Wikimedia, social media, forums and personal blogs are excluded; when trusted source text is unavailable, Pulse says so rather than claiming findings. Private identifiers, private-record failures and source-only/no-web scope do not become public identity searches.

![Public research answer with a citation to a trusted scholarly source](03-trusted-public-research.png)

The source control opens the indexed abstract or provider excerpt, and its link opens the scholarly or institutional record. Citations identify the supporting passage; they do not guarantee that the claim is correct.

![Trusted public research citations in the solid dark theme](04-dark-trusted-public-research.png)

![Trusted public research citations in the phone chat panel](05-mobile-trusted-public-research.png)

![A follow-up about contributions retains the earlier public research topic](13-public-research-follow-up.png)

## Evidence behind these screenshots

Account records, source excerpts and response transports are synthetic; the real deterministic answer builder renders these examples. They document the current citation controls and do not establish live search coverage. The source-domain rules and keyless OpenAlex path are implemented in the API; live authorization checks remain separate from the captures. See the [release validation](../../versions/2026-11-09-system-first-search/validation/results.md).
