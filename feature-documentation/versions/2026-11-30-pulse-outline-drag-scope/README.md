# Pulse syllabus section generation scope

Dragging Pulse onto an editable syllabus field or section keeps generation bounded to that selection. An all-fields request fills each editable field in the selected section, while model output for unrelated syllabus sections is dropped before it reaches the editor. Explicit whole-syllabus wording still broadens generation to the full form.

The Course Outline browser regression uses a real desktop and touch drag and checks the learning outcome, Contents, teaching-learning activities, assessment details and assessment type. Its synthetic model response also tries to change a separate program outcome; the browser confirms that value remains untouched. A separate case verifies that an explicit whole-syllabus request broadens the scope.

No database or API contract changed, so no migration is required. The instructor manual and walkthrough describe the scope rule and the manual includes the populated Course Outline capture.

[Validation](validation/results.md)
