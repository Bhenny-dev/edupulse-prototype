# 30: Add an approved syllabus to a loaded course

## Current assigned-course workflow

An instructor adds an approved syllabus from the class assigned by the Dean or Program Coordinator. A syllabus draft in the personal repository does not replace that course's teaching outline.

1. Open the assigned class from **Home**. In **Stream**, choose **Upload approved syllabus** when the class has no approved, unsuspended retained copy.
2. Drop or choose one approved PDF or DOCX, up to 750 KB. PDFs must contain selectable text. Image-only pages require a searchable copy; EduPulse does not run OCR.
3. Compare the extracted course identity and weekly outline with the original. Unreadable pages and uncertain or unnumbered weeks are shown for review. EduPulse does not infer missing week numbers or verify signatures. The course code and printed academic term must match the loaded class.
4. Confirm the approved-copy acknowledgment and choose **Use syllabus for course**. Wait for the revision-checked save to finish.
5. After saving, the upload area closes and the class header shows **Syllabus**. That view opens the retained original and extracted outline. Courseware generation, checking and delivery remain separate instructor actions.
6. EduPulse then reads the references that the syllabus lists and says which of them can be read.

If an approved shared copy is available, choose it from the class and acknowledge it. The server verifies the retained approved copy before use. A repository draft remains separate from the class's approved teaching outline.

## Which references can be read

After the save, the page shows its progress, for example **Reading 3 references (1 of 3)**. It then counts three groups:

- **Can be read**: EduPulse kept a copy of the page's text, so drafts can use and cite it.
- **Book listings without text**: a catalog knows the book, but its text is not available. Attach a readable copy if you have one.
- **Could not be opened**: the page did not open or asks for a sign-in.

Choose **Show the references** to see their names. **Open references** goes to the **Syllabus sources** panel in **Drafting**, or opens that panel on the **Syllabus** page after an upload there.

Reading needs no AI key and does not count as an AI request. The syllabus is already saved, so nothing that happens here changes it. If you close the class before the end, EduPulse says **Reading stopped. Open references to continue.**

![The class reads the references after the upload](09-reading-references.png)
![The report with the names of the three groups](10-reference-report.png)
![The same report on a phone](mobile-10-reference-report.png)

## Extraction and review limits

The PDF parser reads selectable text, page markers and table geometry. It preserves source pages, wrapped cells and printed week ranges where the text layer provides them. Unreadable pages, missing labels and ambiguous layouts require comparison with the original and instructor review. Provide a searchable copy when a PDF has no selectable text.

The 750 KB approved-file limit is separate from the 4 MB teaching-file limit. A catalog record or unread link does not provide readable source content.

## Current captures

![Assigned course before an approved syllabus is selected](01-empty-course.png)
![Upload approved syllabus form inside the assigned course](02-my-syllabus-upload.png)
![Extracted approved outline awaiting instructor review](03-review-extracted-syllabus.png)
![Read-only syllabus details and extracted outline](04-view-syllabus.png)
![Saved outline ready for courseware work](05-course-added.png)
![Scaled PDF table with wrapped cells and a printed week range](06-scaled-layout-and-size.png)
![Unnumbered outline content shown as a review warning](07-missing-week-review.png)
![Imported syllabus identity in the separate Syllabus Builder](08-imported-builder-identity.png)

![Mobile assigned course before its approved syllabus is selected](mobile-01-empty-course.png)
![Mobile approved-syllabus review](mobile-03-review-extracted-syllabus.png)
![Dark mobile approved-syllabus review](mobile-dark-03-review-extracted-syllabus.png)
![Mobile scaled-file review](mobile-06-scaled-layout-and-size.png)
![Mobile unnumbered-outline warning](mobile-07-missing-week-review.png)
![Mobile imported syllabus identity in the builder](mobile-08-imported-builder-identity.png)

The complete instructor workflow, including weekly materials, assessments, progress and delivery, is in [Manual 44: Instructor course workspace](../44-instructor-course-workspace/README.md#add-the-approved-syllabus-for-a-loaded-course). Current class-management screens are also shown in [Manual 54: Management loaded classes](../54-management-loaded-classes/README.md#upload-the-approved-syllabus-inside-the-class). Personal syllabus drafts and sharing remain in [Manual 45: Syllabus repository](../45-syllabus-repository/README.md).
