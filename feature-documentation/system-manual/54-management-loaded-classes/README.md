# 54 ? Management-loaded classes and approved syllabus intake

The Dean or Program Coordinator loads the course, instructor, block sections and class list, and sets the first day of classes, all from **Home → Course loading**. The assigned class appears automatically on Instructor Home and the enrolled student's Home, including classes awaiting an approved syllabus. Instructor Home contains the assigned class cards without floating **To review** or **Upcoming** shortcuts; use each class's **Scores** and **Stream** for assessment review and delivery dates. Instructors do not create classes or new blocks.

![Instructor Home lists management-loaded classes without Create class](01-instructor-home.png)

## Add students to an existing class

Open the class and choose **Class List**. **Add students** offers an official class-list upload or **Choose individual students**. When an existing roster is present, its **Add students** action remains available. Confirming enrollment checks the current assignment, semester, workspace revision, official student identities and capacity. Existing class-list dialogs restore on reload after current authorization; reload does not submit them.

![Existing class list with an active code and invitation link](05-existing-class-list.png)

Share the active class code, or use **Copy invitation link**. The class card's three-dot menu also offers **Copy invitation link, block ?**. Copying issues no enrollment or code-creation command. A disabled code has no usable invitation until the instructor explicitly creates a new code for that existing class. Replacing a code invalidates its former links while preserving current students.

## Join with an instructor’s class code

1. Sign in to your student account and select **Join Class** next to **Academic term** on **Home**. The button is available before and after you have classes.
2. Enter the seven-character **Class code** from your instructor and select **Find class**.
3. Review the course, instructor, section and term, then select **Confirm Join Class**. If the class is available, it opens. If it is awaiting release, Home shows the saved membership.

![Student Home with the Join Class button and No classes in this term prompt](10-student-home-empty.png)

![Join Class dialog with the Class code field and Find class button](11-student-join-code.png)

If you already have another class at the same time, EduPulse does not add you. The message names that class, its day and its time. Ask your instructor for another block.

In **Admin · Student**, **Join Class** names the selected student and offers the same code lookup and confirmation. Confirming saves that student’s membership and records the Admin action. Reloading restores an open dialog after account verification and clears the code field.

### Use an invitation link

Following the invitation link automatically joins the student's own verified account and opens the class, or Home if its teaching outline is not yet available. Signed-out students first sign in with their student email and password.

![Invitation preserves the destination through student sign-in](07-invitation-sign-in.png)

A browser reload never repeats automatic enrollment. An unfinished invitation stays at its URL and offers **Join class** as an explicit retry. Session or class-record verification failures preserve the destination and provide retry. Invalid, disabled, replaced, unavailable or full classes report the server's reason; a student in another block of the same course is not moved silently.

![Reloaded invitation offers an explicit Join class action](06-invitation-reload.png)

## Upload the approved syllabus inside the class

1. Choose **Upload approved syllabus** from **Stream**. When the class has no approved uploaded file, **Upload syllabi** provides a drop area and file picker. It stays inside the class and accepts one approved PDF or DOCX, up to 750 KB.
2. Compare the extracted identity and outline against the original using **View syllabus**. The course code and any printed academic year/semester must match the loaded class. A mismatch reports an error and saves nothing. Text extraction does not verify signatures; image-only pages need a searchable copy.
3. Check the approved-copy acknowledgment, then choose **Use syllabus for course**. Only this action saves the retained original and approved teaching outline.
4. After the save, the upload area disappears and the header's **Syllabus** button appears. It presents the retained uploaded file and extracted outline. **View uploaded file** and **Download** use that original. The course does not offer another upload that could overwrite it.

![Empty course accepts an approved file directly; its header has no Syllabus button yet](02-empty-course-upload.png)

![Stream shows the weekly topics after the approved syllabus is saved](03-approved-outline.png)

![Syllabus presents the uploaded original and extracted course outline](04-original-syllabus.png)

### Open a syllabus from the local collection

When a matching historical original is available, choose **Syllabus** in the class header and **View original file**. The page shows the PDF and its source academic year. Choose **Download original PDF** to save the same file. If opening the file is interrupted, use **Retry**. Reloading the class restores the reader when the same file is still available.

![Original syllabus PDF open in a page modal with the source academic year and download action](12-class-original-pdf.png)

The class outline appears separately on the Syllabus tab. A class without an available original shows this beside its saved outline. A historical original can be used for reference while the current course plan and approval remain as recorded.

Draft creation, draft editing, the personal library and sharing remain on the separate **Syllabus** page. A repository draft is never the class's approved teaching outline. Reload preserves the course/tab and reads the saved file without saving or enrolling again. Unsaved file previews and form contents are not navigation hints.

![Direct syllabus upload on a phone](08-phone-upload.png)

![Existing-class enrollment controls on a phone](09-phone-class-list.png)

These screenshots use fictional records and controlled UI transport with real generated PDF bytes. Native database tests separately exercise persistent enrollment, role boundaries and rejection of instructor-created blocks. They do not certify a hosted student sign-in or external approval.


The Announcements sidebar now uses the compact **Class Code** card and QR/link popover shown in [Manual 55](../55-class-code-invitations/README.md). The migration also initializes classes and codes atomically when management loads a course without an explicit section. Existing imported sections remain authoritative.
