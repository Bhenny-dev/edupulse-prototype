# CIT Weeks 1 and 2 local demo

This offline demo uses the owner's reviewed AY 2025–2026 syllabus originals as references for an AY 2026–2027 sample. It retains the printed dates and links to the cited page in each original PDF. The sample is separate from the live EduPulse course workspace, attendance, assessment marks and practice history.

![Fictional class selected for Week 2 with simulated completion and a scored practice response](37-local-cit-week-demo.png)

## Build and open

Run from `edupulse-app`. Install the local Python dependency `pymupdf`. Provide a local CSV with columns `course_code`, `course_title` and `block`. The optional `class-blocks.sql` file in the generator folder exports those columns from the linked EduPulse database using a read-only query. No student names, identifiers, or answers belong in that CSV.

```powershell
python scripts/cit-week-demo/build.py --syllabi "path/to/reviewed/Syllabi" --blocks ".data/cit-demo-blocks.csv"
node scripts/cit-week-demo/check.mjs
```

Open `.data/CIT-Weeks-1-and-2-Demo-2026-2027.html` in a browser on the same computer. The builder checks each known PDF's SHA-256 before using its reviewed table row and retains local file links. A changed PDF needs a new source review. Courses without a matching supplied PDF appear under **Courses without a matching source**.

Choose a **Course**, **Class block** and **Week**. Each week shows three sample teaching materials marked opened, two sample assessment responses and two sample practice results. Expand an item to see the exact extracted outline excerpt and open the original PDF. Use **Check practice answer** for a new on-screen result; it does not save an attempt to EduPulse.

Keep the generated HTML, course/block CSV and original PDFs in private local storage. The repository includes only the generator, template, test, and a fictional screenshot. The screenshot uses no live course or student records.
