# 31 - Read and retain syllabus references

## Current course location and initial preparation

In a selected assigned course, open **Manage teaching plan** and choose **Syllabus sources**, the last section after **Weeks and topics**. Adding or explicitly adopting the approved syllabus checks/retains its cited sources and indexes readable non-catalog copies; merely reopening or reloading a course does not repeat that external reading. **Search and read sources** remains the explicit retry for reading and indexing available retained text. A matching **Attach readable copy** supplies the same citation's primary readable context when a book/link cannot be fetched; it is not a different fallback source.

[Manual 44](../44-instructor-course-workspace/README.md#read-the-syllabus-sources-at-the-end) shows the current location. The source/version/citation controls below remain. Ordinary Pulse record questions use system lookup without generation; explicit educational generation can use retained source evidence. Source-list and retained-source captures use the current assigned-course route.

## References from every outline section

**Syllabus sources** combines overall syllabus references with the links in every teaching section. A section shared across weeks lists its source once. Generation prepares the overall references and all sections of the selected week; references belonging only to a different week are not added to that generation request. Older weeks without sections retain their existing resource links.

![References collected from two teaching sections and a shared week](section-reference-links.png)
![Section sources retained with unavailable reading reported separately](section-reference-prepared.png)
![Section references on a phone](mobile-section-reference-links.png)
![Retained section references on a phone](mobile-section-reference-prepared.png)

These captures use fictional course/source transports and a real courseware-generation adapter with controlled model output. They show one overall book entry, a readable section guide and an unavailable second section reading. The obsolete week-level resource projection is excluded. Reading and generation do not restore a link removed from the current sections, alter saved syllabus data or invent contents for the unread source. The existing 80-distinct-reference limit still applies across the complete collected list.

**Who:** instructor or System Admin. **Where:** open an assigned course, choose **Manage teaching plan**, then **Syllabus sources**. The panel also shows when the syllabus lists no reference, so you can [add one](#add-a-reference-in-the-class). Books and links are presented together, including older nested syllabus records. The screenshots below use the current assigned-course route.

1. Open **Syllabus sources** at the end of the weekly sequence; it starts expanded in the current topic view. A link starts as **Link listed · Not read yet**; a book without readable text starts as **Book metadata only**. These entries are planning references, not factual evidence.

   ![Sample book, accessible guide and inaccessible link](01-syllabus-sources.png)

2. Choose **Search and read sources**, or generate a week to prepare its references automatically. An upload of an approved syllabus reads them too ([Manual 30](../30-approved-syllabus-intake/README.md#which-references-can-be-read)). While it works, the panel shows the count, such as **Reading 3 references (0 of 3)**. Reading and reviewing do not require a connected AI model. Existing copies are reused without another network download.

   ![Pending source read](02-reading-sources.png)

3. Check each result. The line under the button counts what can be read, what is a book listing without text and what could not be opened; **Show the references** lists the names. The sample guide is retained; the protected example reports **Source search or reading unavailable**. A failure does not become a successful citation or discard a previously saved copy. Catalog listings and sign-in pages are not retained as book text.

   ![Retained guide and explicitly unread references](03-retained-and-unread.png)

4. Generate and open the learning material. Numbered citations refer to read passages. **References** distinguishes used passages from **Listed in the syllabus; readable text was not used for this draft**. An unread book title cannot substantiate a statement. Outline-topic coverage remains a separate alignment check.

   ![Sample passage citations within a lesson](04-passage-citations.png)

5. At the end, expand **Generation details and references**. Retained sources show their saved date, checksum and **Review retained source**. The source review formats extracted headings, emphasis, lists, tables and code, retaining page markers where present. Open **Source details** for the full bibliographic entry, saved date, page count and checksum. Unpaginated HTML is not assigned invented book pages. Checks measure passage support, not correctness certification.

   ![Source provenance after the draft](05-reference-provenance.png)

   ![Actual sample guide extraction in a full-page reader with checksum and download actions](06-retained-source-review.png)

6. For a book, open its three-dot menu and choose **Attach readable copy**. Supply a readable PDF, DOCX, HTML, TXT or Markdown file up to 2 MB. Check that the supplied book/chapter and edition match the reference. A PDF must contain selectable text; image-only scans need a searchable copy before upload. The system does not bypass restricted access or obtain a full book from a catalog entry.

   ![Book actions including readable attachment](07-book-source-actions.png)

   ![Retained two-page sample book extraction](08-retained-book-copy.png)

7. **Download PDF** exports a formatted reading copy of the retained searchable text, including source details. It is labelled as a reading copy and may be partial when the searchable extract was truncated. **Download retained copy** still returns the unchanged original bytes and verifies SHA-256 in the browser. **Review retained source** opens a full-page reader with a fixed title/close bar, a scrolling reading area and fixed download actions. **Search or read again** checks the link again; changed bytes create a new immutable snapshot. The latest copy supplies later generation. Changing bibliographic metadata creates a separate citation association. **Remove retained version** requires confirmation; existing drafts keep their citation text and checksum, but a deleted copy cannot be reviewed later.

   ![Guide with two saved versions](09-source-versions.png)

![Retained source menu with download and version actions](10-retained-source-actions.png)

![Explicit confirmation before removing a retained version](11-remove-confirmation.png)

## Add a reference in the class

Drafts need a source with readable text. When the syllabus lists none, or none of them can be read, add your own:

1. In **Syllabus sources**, open **Add a reference**. It is already open when the syllabus lists no reference.
2. Paste a **Source link** and choose **Add link**, or choose **Upload reference file** (PDF, DOCX, HTML, TXT or Markdown, up to 2 MB).
3. EduPulse reads it, keeps the text and indexes it for search. The next draft can use and cite it.

![The panel of a syllabus without references](16-add-a-reference.png)

The new entry says **Added by you, not in the approved syllabus file**. The approved file itself does not change. To take the entry out again, open its three-dot menu and choose **Remove added reference**; the saved copy of its text stays in your account.

![A reference that was added in the class](17-added-reference.png)
![The added reference on a phone](mobile-17-added-reference.png)

For a reference that the syllabus does list, use **Find other pages**, **Attach source link** or **Attach readable copy** in its menu instead. A page chosen with **Use this page** is also indexed.

## Keep and read the copies

The source list retains its expanded state when returning from a document. Copies are private to the signed-in account, including during admin account support views; shared syllabi do not share private book files automatically. Up to 200 versions are retained per account. Only the first 150,000 extracted characters per copy are searchable, with truncation disclosed; original bytes remain downloadable. A source failure leaves manual authoring available and cannot become factual evidence. AI courseware generation requires usable readable source context; listed metadata alone does not satisfy that requirement. Generation does not check or publish a draft.

The same controls stack on phones and use the existing dark surfaces.

![Source list on a phone](mobile-01-syllabus-sources.png)

![Phone retained and unavailable states](mobile-03-retained-and-unread.png)

![Source list in dark mode](dark-01-syllabus-sources.png)

![Dark retained and unavailable states](dark-03-retained-and-unread.png)

The attached sample Markdown renders its headings, bold text, list and table in the reader. The PDF action exports that formatting; the original Markdown remains separately downloadable.

![Formatted sample reading in a full-page reader with persistent actions](12-formatted-source-review.png)

Scroll within the reading area to continue through the table and list. The title and download actions remain available.

![Formatted comparison table and list](13-source-table-and-list.png)

![Formatted reading in dark mode](dark-12-formatted-source-review.png)

![Formatted reading on a phone](mobile-12-formatted-source-review.png)

![Phone table and list after scrolling](mobile-13-source-table-and-list.png)

## Evidence boundaries

These captures use controlled account, source and provider transports with original sample teaching text. The book attachment uses actual generated PDF bytes and extraction. They prove interaction and presentation, not a real institution's book contents or paid inference quality. Native tests separately exercise real PDF extraction, private persistence, generation citations and HTTP delivery. A live RFC download proves public fetching and cache reuse; a rolled-back hosted SQL canary proves ownership, immutable copies and denied access. See [release validation](../../versions/2026-11-09-retained-syllabus-sources/validation/results.md).

New references can also be added in **Syllabus Builder → References** using a link or readable file, with automatic metadata extraction and retryable private indexing. See [Manual 35](../35-reference-intake/README.md). Removing a retained version also removes its associated indexed search passages; removing only the syllabus reference keeps the private copy for reuse.

Previously saved catalog/search HTML is now identified as metadata-only and excluded from teaching evidence and indexing. Its original remains inspectable. See the [older retained listing example](../35-reference-intake/README.md#older-retained-listings). Readable files attached separately remain eligible.

## See the recorded source of a section or question

Every section and question the AI wrote has a **Source passage** button. It opens the passage that was recorded when the draft was made, and for a question also the reference behind the lesson section. [Manual 44](../44-instructor-course-workspace/README.md#verify-the-sources-of-a-generated-draft) shows the steps. Use the search below when you want to look for the basis of any other words.

## Inspect the basis of a selected generated passage

To ask in words, type *Where is question 3 of the IT 204 week 2 quiz from?* in Pulse ([steps](../09-pulse-actions/README.md#ask-where-something-comes-from)). It reads the passage recorded when the item was written.

Select text in the generated document or an instructor assessment question and choose **Find source for selection**. EduPulse searches the retained copies associated with that draft. The **Source basis** popover shows the selected generated passage, actual source excerpts, page/section where available, and a highlighted exact match or related sentence. A related passage is a possible basis, not verification of every generated claim. No match is reported explicitly. **Open retained copy** opens the saved text and provenance.

![Actual sample source excerpt highlighted in the popover](source-popover.png)
![Phone source inspection](mobile-source-popover.png)

If you select a different passage while the popover is open, the displayed quote and result stay on the previous passage until you choose **Update source basis** inside the popover. This control remains available on a phone, where the popover can cover the reader's original selection button.

![The previous quote remains visible with the in-panel update action](source-popover-update-action.png)
![Phone source-basis panel with its in-panel update action](mobile-source-popover-update-action.png)
![Updated source basis for a newly selected passage](source-popover-updated.png)
![Phone updated source basis for a newly selected passage](mobile-source-popover-updated.png)

**Explain in Pulse** sends the generated selection and matched source excerpt to the chat panel as an explicit educational draft request. Its prompt asks the model to distinguish ideas directly supported by the source, original examples and unsupported claims. This uses AI provider access and quota; if the provider is unavailable, Pulse reports that failure and does not alter the teaching item. A deliberate reload restores the source view after authorization and rechecks the content signature and retained-source access; it never sends another explanation or runs generation.

![Selected text and retained basis passed into Pulse](source-in-pulse.png)
![Phone source explanation](mobile-source-in-pulse.png)

These eight captures use controlled account/source transports and a labelled synthetic explanation. The desktop/phone regression keeps the first quote bound to its completed lookup, then uses the in-popover update action to inspect a second selection. It also verifies that Explain in Pulse routes an explicit draft request with both the selected passage and matched retained excerpt. The source-selection interface and reload controls are real; native checks separately verify actual chunk lookup/highlight offsets, source ownership and denied cross-account access. They do not establish live model quality or permission to download restricted books. Existing size, extraction and partial-search limits remain visible.

The displayed quote and **Explain in Pulse** remain bound to the passage whose lookup completed. Selecting different text leaves the existing result unchanged until **Update source basis** starts another lookup; earlier source results are never relabelled as evidence for the new selection.

## Repaired citations and online lookup

Syllabus import joins physical title and publisher continuation lines, repairs wrapped URL paths and DOI suffixes, separates adjacent numbered citations, and stops at approval signatories. Books/Online headings and institutional page footers are excluded. Printed detached edition suffixes are reattached only where an edition number is present. Author/year/publisher fields are separated; malformed dates and absent authors remain as printed instead of being invented. Existing saved split entries such as a trailing **making** are repaired in the source read model without modifying the original approved file or saved draft. The original invalid year remains visible until an online record can identify a possible discrepancy.

**Search and read sources** processes every entry individually, including books without links. Each completed result appears before the next is requested; existing copies are reused. Citation-specific Open Library lookup compares titles, subtitles and author metadata. A close catalog match is retained as a formatted metadata record, with a source link and explicit edition/year warnings. It does not establish that the catalog's first-publication year is the cited edition. A missing/uncertain match is reported; no replacement is invented.

![One repaired citation and explicit catalog-only status](14-repaired-citation.png)

**Original syllabus citation** preserves the imported wording. The summary separates **retained text** from **catalog records**. Catalog metadata cannot be indexed or used as teaching evidence. A readable supplied book/chapter can replace its metadata-only latest copy while earlier versions remain retained.

![Formatted catalog review with the original-year discrepancy](15-catalog-metadata-review.png)

Readable public linked files and uploaded copies are indexed for private knowledge search, associated with the course when available. Failed indexing is reported separately from a successful retention. Search/catalog/login pages cannot become teaching contents. Downloads still enforce public-network checks, no credentials, a 2 MB byte cap and explicit 150,000-character truncation. No full-text access, complete book, or edition is claimed when only catalog metadata or a partial web page is available. Use **Attach readable copy** for protected, scanned or unavailable contents.


The source reader and source action menu restore after deliberate reload using scoped navigation IDs only. The source list is read again before either opens; retained content, account data and commands are not stored as navigation hints. Restoration never replays source discovery, indexing, attachment or removal. Closing the reader with its close control or Escape returns keyboard focus to the originating **View** button after the browser settles its focus across two animation frames.
