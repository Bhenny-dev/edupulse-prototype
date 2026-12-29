/** How many questions one assessment can have. The generator, the editor and the server use this limit. */
export const ASSESSMENT_QUESTIONS = { min: 3, max: 200 } as const
/** A lesson with six contents can already have more than 30 sections, so the AI can edit one of up to 100. */
export const MATERIAL_SECTIONS = 100
