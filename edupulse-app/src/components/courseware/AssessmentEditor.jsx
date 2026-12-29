import { Spinner } from '../ui/LoadingFeedback'
import './contentEditing.css'
import TeachingAttachments from './TeachingAttachments'
import DraftSourceNote from './DraftSourceNote'
import SourcePassageInspector from './SourcePassageInspector'
import {ASSESSMENT_FORMATS,writtenFormat,assessmentLabel} from '../../data/assessmentFormats'
import { ASSESSMENT_QUESTIONS } from '../../lib/assessmentLimits'
import { useEffect, useState } from 'react'
import { ArrowLeft, Plus, Trash2, Check, Save, RotateCcw } from 'lucide-react'
import { useToast } from '../../context/ToastContext'
import DraftEvidence from '../ai/DraftEvidence'
import CoursewareText from './CoursewareText'
import AutoTextarea from '../ui/AutoTextarea'
import { useContentEditorTool } from '../../agents/useContentEditorTool'
import { jsonValue } from '../../utils/jsonValue'

/* ─── Assessment Editor / Viewer ───
 * Assessment with 3 to 200 objective or instructor-marked questions.
 * Instructors see editable fields; students see a clean take view.
 */

/** Matches the publishing bound (3 to 200 questions, migration 20261127120000; R-I7 asks for 50 or more generated items). */
const MAX_QUESTIONS = ASSESSMENT_QUESTIONS.max

export default function AssessmentEditor({ content, onBack, isStudent = false, onSave, topics=[], onAttachFile, onAttachLink, attachBlocked, onSubmissionBinChange, onEditingChange }) {
  const { addToast } = useToast()
  const current = content?.questions, [questions, setQuestions] = useState(current || []), [saved, setSaved] = useState(current)
  const edited = !isStudent && jsonValue(questions) !== jsonValue(saved || [])
  // The saved questions can change while the editor is open, for example through "Change with AI". Without unsaved edits it shows the new ones.
  if (current !== saved) {
    setSaved(current)
    if (!edited) setQuestions(current || [])
  }
  useEffect(() => { onEditingChange?.(edited); return () => onEditingChange?.(false) }, [edited, onEditingChange])
  const [answers, setAnswers] = useState({})
  const [saving, setSaving] = useState(false), [saveError, setSaveError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  useContentEditorTool(content, { ...content, questions }, next => setQuestions(next.questions), isStudent, onBack)

  if (!content) return null

  const updateQuestion = (idx, field, value) => {
    setQuestions(prev => {
      const next = [...prev]
      next[idx] = { ...next[idx], [field]: value }
      return next
    })
  }

  const updateOption = (qIdx, optIdx, value) => {
    setQuestions(prev => {
      const next = [...prev]
      const opts = [...next[qIdx].options]
      opts[optIdx] = typeof opts[optIdx]==='string' ? value : { ...opts[optIdx], text: value }
      next[qIdx] = { ...next[qIdx], options: opts }
      return next
    })
  }

  const setCorrectAnswer = (qIdx, optIdx) => {
    setQuestions(prev => {
      const next = [...prev]
      next[qIdx] = { ...next[qIdx], correctIndex: optIdx }
      return next
    })
  }

  const changeType = (idx, type) => setQuestions(previous => previous.map((question, index) => {
    if (index !== idx) return question
    const responseFormat=writtenFormat(type)?type:undefined
    const storageType=responseFormat?'short_answer':type
    const options = responseFormat?[]:type === 'true_false' ? ['True', 'False'] : question.options?.length === 4 ? question.options : ['', '', '', '']
    return { ...question, type:storageType,responseFormat, options, correctIndex: Number.isInteger(question.correctIndex) && question.correctIndex < options.length ? question.correctIndex : 0 }
  }))

  const addQuestion = () => {
    if (questions.length >= MAX_QUESTIONS) return
    setQuestions(prev => [...prev, {
      id: `q${prev.length + 1}`,
      text: '',
      options: [
        { label: 'A', text: '' },
        { label: 'B', text: '' },
        { label: 'C', text: '' },
        { label: 'D', text: '' },
      ],
      correctIndex: 0,
    }])
  }

  const removeQuestion = (idx) => {
    if (questions.length <= 3) return
    setQuestions(prev => prev.filter((_, i) => i !== idx))
  }

  const handleStudentAnswer = (qIdx, optIdx) => {
    if (submitted) return
    setAnswers(prev => ({ ...prev, [qIdx]: optIdx }))
  }

  const handleSubmit = () => {
    setSubmitted(true)
  }

  const handleRetake = () => {
    setAnswers({})
    setSubmitted(false)
  }

  const saveEdits = async () => {
    if (saving) return
    setSaving(true); setSaveError('')
    try { if (onSave) await onSave(questions); addToast('Assessment saved', 'success') }
    catch (error) { setSaveError(error.message || 'The assessment could not be saved. Review it and retry.') }
    finally { setSaving(false) }
  }

  const score = submitted ? questions.reduce((acc, q, i) => acc + (answers[i] === q.correctIndex ? 1 : 0), 0) : 0

  return (
    <div className="assessment-editor">
      {/* Toolbar */}
      <div style={{
        maxWidth: isStudent ? '850px' : '1200px', margin: '0 auto', padding: '0 24px',
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px', marginBottom: '16px',
      }}>
        <button className="btn btn-ghost btn-sm" onClick={onBack}>
          <ArrowLeft size={14} /> Back
        </button>
        <div style={{ flex: 1 }} />
        {onEditingChange && edited && <button className="btn btn-ghost btn-sm" disabled={saving} onClick={() => setQuestions(saved || [])}><RotateCcw size={14} /> Cancel edits</button>}
        {!isStudent && (
          <button aria-busy={Boolean(saving)} className="btn btn-primary btn-sm" disabled={saving} onClick={saveEdits}>
            {saving ? <Spinner size={14} /> : <Save size={14} />} Save Assessment
          </button>
        )}
        {isStudent && !submitted && (
          <button
            className="btn btn-primary btn-sm"
            onClick={handleSubmit}
            disabled={Object.keys(answers).length < questions.length}
          >
            <Check size={14} /> Submit Answers
          </button>
        )}
      </div>

      {/* A4 Assessment Page */}
      <div className={`assessment-page ${!isStudent ? 'cw-wide-editor' : ''}`}>
        {/* Header */}
        <div className="assessment-header">
          <div className="assessment-institution">King's College of the Philippines</div>
          <div className="assessment-department">College of Information Technology</div>
        </div>

        {/* Title */}
        <h1 className="assessment-title">{content.title}</h1>
        {!isStudent && content.ai?.requestedQuestionCount > questions.length && <p className="reader-notice" role="status">
          <strong>Partial assessment draft</strong> · {questions.length} of {content.ai.requestedQuestionCount} requested questions. Review the draft and add any questions still needed.
        </p>}
        {onSubmissionBinChange && <SubmissionBinToggle checked={Boolean(content.submissionBin)} disabled={Boolean(attachBlocked)} save={onSubmissionBinChange}/>}
        <TeachingAttachments attachments={content.attachments} onAttachFile={onAttachFile} onAttachLink={onAttachLink} attachBlocked={attachBlocked} />
        <div className="assessment-subtitle">{content.subtitle}</div>

        {/* Meta info */}
        <div className="assessment-meta">
          <span>Total Points: <strong>{questions.length}</strong></span>
          <span>Time Limit: <strong>{content.assessmentPolicy?.durationSeconds ? `${content.assessmentPolicy.durationSeconds/60} minutes` : 'No time limit specified'}</strong></span>
          <span>Questions: <strong>{questions.length}</strong></span>
        </div>

        {/* Instructions */}
        <div className="assessment-instructions">
          <CoursewareText>{content.description || 'Answer all questions. Select the best answer for each question.'}</CoursewareText>
        </div>

        {saveError && <p role="alert">{saveError}</p>}
        {/* Questions */}
        <SourcePassageInspector content={{...content,questions}}><div className="assessment-questions">
          {questions.map((q, qIdx) => (
            <div key={q.id} className="assessment-question" data-source-section={qIdx}>
              <div className="assessment-question-header">
                <span className="assessment-question-number">Question {qIdx + 1}</span>
                {!isStudent&&<DraftSourceNote item={q} content={content} index={qIdx}/>}
                {!isStudent && (
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '2px 6px', color: 'var(--red-400)' }}
                    onClick={() => removeQuestion(qIdx)}
                    disabled={questions.length <= 3}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>

              {isStudent ? (
                <div className="assessment-question-text"><CoursewareText>{q.text}</CoursewareText></div>
              ) : (
                <AutoTextarea rows={1}
                  className="form-input assessment-question-input" data-pulse-field={`questions.${qIdx}.text`} aria-label={`Question ${qIdx + 1} text`}
                  value={q.text}
                  onChange={e => updateQuestion(qIdx, 'text', e.target.value)}
                  placeholder="Enter question text..."
                />
              )}

              {!isStudent&&<div className="academic-filters"><label className="academic-filter">Question {qIdx+1} syllabus topic<select className="form-select" value={q.topic || ''} onChange={event=>updateQuestion(qIdx,'topic',event.target.value)}><option value="">Unmapped — excluded from topic mastery</option>{topics.map(topic=><option key={topic}>{topic}</option>)}</select></label><label className="academic-filter">Question {qIdx+1} response type<select className="form-select" value={q.responseFormat || (q.type==='short_answer'?'essay':q.type) || 'multiple_choice'} onChange={event=>changeType(qIdx,event.target.value)}>{ASSESSMENT_FORMATS.map(format=><option key={format.id} value={format.id}>{format.label}</option>)}</select></label></div>}
              <div className="assessment-options">
                {q.type==='short_answer'?<p>{assessmentLabel(q.responseFormat)}. The instructor marks this response after submission.</p>:(q.options || []).map((opt, optIdx) => {
                  const isSelected = isStudent ? answers[qIdx] === optIdx : q.correctIndex === optIdx
                  const isCorrect = submitted && optIdx === q.correctIndex
                  const isWrong = submitted && answers[qIdx] === optIdx && optIdx !== q.correctIndex

                  return (
                    <div
                      key={optIdx}
                      className={`assessment-option ${isSelected ? 'selected' : ''} ${isCorrect ? 'correct' : ''} ${isWrong ? 'wrong' : ''}`}
                      onClick={() => isStudent ? handleStudentAnswer(qIdx, optIdx) : setCorrectAnswer(qIdx, optIdx)}
                    >
                      <span className="assessment-option-label">{typeof opt==='string'?String.fromCharCode(65+optIdx):opt.label}</span>
                      {isStudent || q.type==='true_false' ? (
                        <span className="assessment-option-text"><CoursewareText inline>{typeof opt==='string'?opt:opt.text}</CoursewareText></span>
                      ) : (
                        <AutoTextarea rows={1}
                          className="assessment-option-input" data-pulse-field={`questions.${qIdx}.options.${optIdx}${typeof opt === 'string' ? '' : '.text'}`} aria-label={`Question ${qIdx + 1} option ${optIdx + 1}`}
                          value={typeof opt==='string'?opt:opt.text}
                          onChange={e => updateOption(qIdx, optIdx, e.target.value)}
                          placeholder={`Option ${opt.label}...`}
                          onClick={e => e.stopPropagation()}
                        />
                      )}
                      {!isStudent && isSelected && (
                        <Check size={14} style={{ color: 'var(--green-500)', marginLeft: 'auto', flexShrink: 0 }} />
                      )}
                      {submitted && isCorrect && (
                        <span className="assessment-option-badge" style={{ background: 'var(--green-100, #dcfce7)', color: 'var(--green-700, #15803d)' }}>Correct</span>
                      )}
                      {isWrong && (
                        <span className="assessment-option-badge" style={{ background: 'var(--red-100, #fee2e2)', color: 'var(--red-700, #b91c1c)' }}>Your answer</span>
                      )}
                    </div>
                  )
                })}
              </div>
              {!isStudent && <label style={{ display: 'grid', gap: 8, marginTop: 12 }}>Answer explanation
                <AutoTextarea className="form-input" rows={3} data-pulse-field={`questions.${qIdx}.explanation`} aria-label={`Question ${qIdx + 1} explanation`} value={q.explanation || ''} onChange={e => updateQuestion(qIdx, 'explanation', e.target.value)} placeholder="Explain why the selected answer is correct, using course references." />
              </label>}
              {isStudent && submitted && q.explanation && <CoursewareText>{q.explanation}</CoursewareText>}
            </div>
          ))}
        </div>

        </SourcePassageInspector>
        {/* Add question button (instructor only) */}
        {!isStudent && questions.length < MAX_QUESTIONS && (
          <button className="btn btn-ghost" style={{ margin: '0 72px 20px' }} onClick={addQuestion}>
            <Plus size={14} /> Add Question ({questions.length}/{MAX_QUESTIONS})
          </button>
        )}

        {/* Results (student, after submit) */}
        {isStudent && submitted && (
          <div className="assessment-results">
            <div className="assessment-results-score">
              Score: {score} / {questions.length} ({questions.length > 0 ? Math.round((score / questions.length) * 100) : 0}%)
            </div>
            <button className="btn btn-secondary" onClick={handleRetake} style={{ marginTop: '12px' }}>
              <RotateCcw size={14} /> Retake
            </button>
          </div>
        )}

        {!isStudent && <DraftEvidence metadata={content.ai} />}

        {/* Footer */}
        <div className="assessment-footer">
          <div>Page 1 of 1</div>
          <div>{content.title} — Assessment</div>
        </div>
      </div>

      <style>{`
        .assessment-page {
          max-width: 850px;
          margin: 0 auto;
          background: var(--white);
          border-radius: var(--radius-lg);
          box-shadow: 0 2px 12px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.04);
          overflow: hidden;
        }
        .assessment-header {
          text-align: center;
          padding: 48px 72px 16px;
          border-bottom: 2px solid var(--gray-800);
        }
        .assessment-institution {
          font-family: var(--font-heading);
          font-weight: 700;
          font-size: 1.125rem;
          color: var(--gray-900);
        }
        .assessment-department {
          font-size: 0.8125rem;
          color: var(--gray-500);
          margin-top: 2px;
        }
        .assessment-title {
          font-family: var(--font-heading);
          font-weight: 700;
          font-size: 1.25rem;
          color: var(--gray-900);
          text-align: center;
          padding: 24px 72px 0;
          margin: 0;
        }
        .assessment-subtitle {
          text-align: center;
          font-size: 0.8125rem;
          font-weight: 600;
          color: var(--sky-600);
          text-transform: uppercase;
          letter-spacing: 1px;
          padding: 6px 72px 16px;
        }
        .assessment-meta {
          display: flex;
          justify-content: center;
          gap: 24px;
          padding: 0 72px 16px;
          font-size: 0.8125rem;
          color: var(--gray-500);
        }
        .assessment-instructions {
          margin: 0 72px 24px;
          padding: 12px 16px;
          background: var(--sky-50);
          border: 1px solid var(--sky-200);
          border-radius: var(--radius-md);
          font-size: 0.8125rem;
          color: var(--gray-700);
          line-height: 1.6;
        }
        .assessment-questions {
          padding: 0 72px 24px;
        }
        .assessment-question {
          margin-bottom: 24px;
        }
        .assessment-question-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 8px;
        }
        .assessment-question-number {
          font-weight: 700;
          font-size: 0.8125rem;
          color: var(--sky-600);
        }
        .assessment-question-text {
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--gray-900);
          margin-bottom: 10px;
          line-height: 1.5;
        }
        .assessment-question-input {
          width: 100%;
          font-weight: 600;
          margin-bottom: 10px;
        }
        .assessment-options {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding-left: 16px;
        }
        .assessment-option {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          border: 1px solid var(--gray-200);
          border-radius: var(--radius-md);
          cursor: pointer;
          transition: all 0.15s;
          font-size: 0.8125rem;
        }
        .assessment-option:hover {
          border-color: var(--sky-300);
          background: var(--sky-50);
        }
        .assessment-option.selected {
          border-color: var(--sky-400);
          background: var(--sky-50);
        }
        .assessment-option.correct {
          border-color: var(--green-400, #4ade80);
          background: var(--green-50, #f0fdf4);
        }
        .assessment-option.wrong {
          border-color: var(--red-400, #f87171);
          background: var(--red-50, #fef2f2);
        }
        .assessment-option-label {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: var(--gray-100);
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 0.75rem;
          color: var(--gray-600);
          flex-shrink: 0;
        }
        .assessment-option.selected .assessment-option-label {
          background: var(--sky-500);
          color: #fff;
        }
        .assessment-option.correct .assessment-option-label {
          background: var(--green-500, #22c55e);
          color: #fff;
        }
        .assessment-option.wrong .assessment-option-label {
          background: var(--red-500, #ef4444);
          color: #fff;
        }
        .assessment-option-text {
          flex: 1;
          color: var(--gray-700);
        }
        .assessment-option-input {
          flex: 1;
          border: none;
          background: transparent;
          font-size: 0.8125rem;
          color: var(--gray-700);
          outline: none;
          padding: 0;
        }
        .assessment-option-badge {
          font-size: 0.625rem;
          font-weight: 600;
          padding: 2px 6px;
          border-radius: var(--radius-sm);
          flex-shrink: 0;
        }
        .assessment-results {
          margin: 0 72px 24px;
          padding: 16px;
          background: var(--sky-50);
          border: 1px solid var(--sky-200);
          border-radius: var(--radius-md);
          text-align: center;
        }
        .assessment-results-score {
          font-size: 1.125rem;
          font-weight: 700;
          color: var(--sky-600);
        }
        .assessment-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 72px;
          border-top: 1px solid var(--gray-200);
          font-size: 0.6875rem;
          color: var(--gray-400);
        }
        @media (max-width: 767px) {
          .assessment-header, .assessment-title, .assessment-subtitle, .assessment-meta, .assessment-questions, .assessment-footer { padding-left: 20px; padding-right: 20px; }
          .assessment-instructions, .assessment-results { margin-left: 20px; margin-right: 20px; }
          .assessment-meta, .assessment-footer { flex-wrap: wrap; gap: 8px; }
          .assessment-option-input { min-width: 0; }
        }
        @media print {
          .ai-draft-evidence { display: none; }
          .assessment-page { box-shadow: none; border-radius: 0; max-width: 100%; }
        }
      `}</style>
    </div>
  )
}

function SubmissionBinToggle({ checked, disabled, save }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const toggle = async event => {
    const enabled = event.target.checked
    setBusy(true); setError('')
    try { await save(enabled) } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <div className="mb-16">
    <label>{busy && <Spinner />}<input type="checkbox" checked={checked} disabled={disabled || busy} onChange={toggle}/> Include a submission bin</label>
    {error && <p role="alert">{error}</p>}
  </div>
}
