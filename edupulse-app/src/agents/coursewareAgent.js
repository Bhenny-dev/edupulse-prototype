import { defineAgent } from './defineAgent'

export default defineAgent({
  id: 'courseware',
  zone: 'courseware',
  label: 'Courseware',
  roles: ['instructor', 'admin', 'dean', 'associate_dean', 'student'],
  greeting: user => user?.role === 'student'
    ? "Looking for something specific here? I can explain released course materials, but I can't answer assessment items."
    : user?.role === 'admin'
      ? 'This view shows an assigned class and its courseware controls. Want a quick guide to the displayed statuses?'
      : 'Want to manage a class teaching plan, review a draft, or check delivery?',
  intents: [
    {
      key: 'generate', label: 'Generate courseware from my outline', roles: ['instructor'],
      steps: [
        { title: 'Open the assigned class', body: 'Choose a Dean-assigned class from Home, then open Drafting, or Manage teaching plan on its Stream. The plan follows the active syllabus weeks and topics.' },
        { title: 'Generate drafts', body: 'Select Generate drafts for a week, or open a topic to add or generate one item. Finished weeks are read-only. The teaching material comes first. An AI assessment must be based on readable text from the teaching materials it covers, including readable attached files.', event: 'courseware-generated', hint: 'Save a teaching-material draft from the current topic to continue.' },
        { title: 'Review evidence and answers', body: 'Open the topic, review each material and assessment, and follow source references to the cited passage or original resource. Confirm the assessment covers the teaching materials and check its answer explanations.', event: 'courseware-checked', hint: 'Mark the reviewed teaching-material draft checked to continue.' },
        { title: 'Check and deliver', body: 'Mark the reviewed draft checked, then choose Deliver to students. Use Delivery settings to review release times, deadlines, duration and attempt rules before delivery.' },
      ],
    },
    {
      key: 'review', label: 'Help me review the teaching plan', roles: ['instructor'],
      steps: [
        { title: 'Open the class plan', body: 'On the class Stream, choose Manage teaching plan and expand the week and topic you want to review.' },
        { title: 'Follow the teaching sequence', body: 'Review teaching materials before their assessments. Open each item to inspect its content, sources and assessment coverage.' },
        { title: 'Check and deliver deliberately', body: 'Mark accurate drafts checked, then deliver them to the class. Students see the confirmed delivered subset; drafts and private answer keys stay with the instructor.' },
      ],
    },
    {
      key: 'itembank', label: 'Find an existing teaching item', roles: ['instructor'],
      steps: [
        { title: 'Choose a class and topic', body: 'Open the assigned class from Home, then use Manage teaching plan or Open topic in Stream to find its saved materials and assessments.' },
        { title: 'Preview before reusing', body: 'Check that its outline topic, readable sources and covered teaching materials still match the class plan.' },
      ],
    },
    {
      key: 'explain', label: 'Explain what I’m looking at', roles: ['student', 'admin'],
      steps: [
        { title: 'Displayed materials', body: 'This view may contain sample courseware. Verify availability with your instructor.' },
        { title: 'How a generated draft is grounded', body: 'New drafts use an active syllabus and readable course sources, then require instructor review. This preview does not verify delivery to your block.' },
      ],
    },
  ],
})
