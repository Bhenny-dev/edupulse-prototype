/** @param {{provenance?: {populationVersion?: string}, approvedFile?: {name?: string}} | null | undefined} syllabus */
export const populationSyllabusFile = syllabus => syllabus?.provenance?.populationVersion === 'academic-population-2026-11-25-scoped'
  && /-course-syllabus\.pdf$/i.test(syllabus.approvedFile?.name || '')
