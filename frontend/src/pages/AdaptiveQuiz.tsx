import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { apiError } from '../services/api'

const TYPES = {
  mcq: 'Multiple choice', true_false: 'True / false', short_answer: 'Short answer',
  long_answer: 'Long answer', conceptual: 'Conceptual', comparison: 'Comparison',
  scenario: 'Scenario', application: 'Application', numerical: 'Numerical',
}
type QuestionType = keyof typeof TYPES
type Option = { id: string; name: string }
type Question = {
  id: string; concept: string; question: string; type: QuestionType; options?: string[]
  difficulty: string; answered: boolean; correct_answer?: string; explanation?: string
  solution_steps?: string[]; formula?: string; unit?: string
}
type Answer = { answer: string; correct?: boolean | null; skipped?: boolean; self_assessment?: string | null }
type Quiz = {
  id: string; status: string; questions: Question[]; answers: Record<string, Answer>
  recommended_id?: string | null
}
type Recommendation = { summary: string; mastery: number; entropy: number; information_gain: number; guess: number; slip: number }
type QuizResponse = { quiz: Quiz; warning?: string; recommendation: Recommendation | null }
const assessments = { correct: 'Correct', partial: 'Partly correct', incorrect: 'Incorrect' }
function toggle<T>(items: T[], item: T) {
  return items.includes(item) ? items.filter((value) => value !== item) : [...items, item]
}

export default function AdaptiveQuiz() {
  const [params] = useSearchParams()
  return <QuizSession key={params.toString()} initialCourse={params.get('course') ?? ''} focus={params.get('concept') ?? ''} />
}

function QuizSession({ initialCourse, focus }: { initialCourse: string; focus: string }) {
  const [courses, setCourses] = useState<Option[] | null>(null)
  const [courseId, setCourseId] = useState(initialCourse)
  const [materials, setMaterials] = useState<{ courseId: string; concepts: Option[]; docs: Option[] } | null>(null)
  const [form, setForm] = useState({
    count: 12, mode: 'adaptive', difficulty: 'medium', feedback: 'immediate',
    types: ['mcq', 'true_false', 'short_answer', 'numerical'] as QuestionType[],
    concepts: focus ? [focus] : [], document_ids: [] as string[],
  })
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null)
  const [current, setCurrent] = useState('')
  const [answer, setAnswer] = useState('')
  const [assessment, setAssessment] = useState<keyof typeof assessments | ''>('')
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [busy, setBusy] = useState(false)
  const [summary, setSummary] = useState(false)
  const panelTitle = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let active = true
    api.get<Option[]>('/courses').then(({ data }) => {
      if (!active) return
      setCourses(data)
      if (!data.some((course) => course.id === initialCourse)) {
        setCourseId(data[0]?.id ?? '')
        setForm((value) => ({ ...value, concepts: [] }))
      }
    }).catch((err) => { if (active) setError(apiError(err, 'Could not load courses.')) })
    return () => { active = false }
  }, [initialCourse])
  useEffect(() => {
    if (!courseId) return
    let active = true
    Promise.all([
      api.get<Option[]>(`/concepts/course/${courseId}`),
      api.get<{ id: string; filename: string }[]>(`/documents/course/${courseId}`),
    ]).then(([concepts, docs]) => {
      if (active) setMaterials({ courseId, concepts: concepts.data, docs: docs.data.map((doc) => ({ id: doc.id, name: doc.filename })) })
    }).catch((err) => { if (active) setError(apiError(err, 'Could not load materials for this course.')) })
    return () => { active = false }
  }, [courseId])
  useEffect(() => { if (current || summary) panelTitle.current?.focus() }, [current, summary])
  const changeCourse = (id: string) => {
    setCourseId(id)
    setMaterials(null)
    setError('')
    setForm((value) => ({ ...value, concepts: [], document_ids: [] }))
  }
  const move = (id: string) => {
    setCurrent(id)
    setAnswer('')
    setAssessment('')
    setError('')
    setSummary(false)
  }

  const start = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy || !courseId || !form.types.length) return
    setBusy(true)
    setError('')
    setWarning('')
    try {
      const { data } = await api.post<QuizResponse>('/quizzes/start', { course_id: courseId, ...form })
      const questions = data.quiz.questions
      const missing = form.types.filter((type) => !questions.some((item) => item.type === type))
      setWarning([
        data.warning,
        questions.length < form.count ? `Prepared ${questions.length} of ${form.count} requested questions.` : '',
        missing.length ? `Not included: ${missing.map((type) => TYPES[type]).join(', ')}.` : '',
      ].filter(Boolean).join(' '))
      setQuiz(data.quiz)
      setRecommendation(data.recommendation)
      move(data.quiz.recommended_id || questions[0].id)
    } catch (err) {
      setError(apiError(err, 'Could not start the quiz.'))
    } finally { setBusy(false) }
  }

  const question = quiz?.questions.find((item) => item.id === current)
  const submit = async (skipped = false) => {
    if (busy || !quiz || !question || question.answered || (!skipped && !answer.trim())) return
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post<QuizResponse>(`/quizzes/${quiz.id}/answer`, {
        question_id: question.id, answer: skipped ? 'not sure' : answer, self_assessment: skipped ? null : assessment || null,
      })
      setQuiz(data.quiz)
      setRecommendation(data.recommendation)
    } catch (err) {
      setError(apiError(err, 'Could not submit the answer.'))
    } finally { setBusy(false) }
  }

  if (!quiz) {
    const sources = materials?.courseId === courseId ? materials : null
    const topics = Array.from(new Set([...(sources?.concepts.map((item) => item.name) ?? []), ...form.concepts]))
    return <div className="dashboard-page">
      <header className="page-header"><div><p className="breadcrumb">Quiz</p><h1>Set up a practice quiz</h1><p className="hint">Generate questions from your course materials.</p></div></header>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!courses ? (!error && <p role="status">Loading courses…</p>) : !courses.length ? (
        <div className="panel empty-state"><h2>Add a course to get started</h2><p>Upload study materials before generating a quiz.</p><Link className="button primary" to="/app/courses">Open courses</Link></div>
      ) : <form className="panel quiz-setup study-form" onSubmit={start}>
        <fieldset className="study-fields" disabled={busy}>
          <div className="field-grid">
            <label>Course<select value={courseId} onChange={(e) => changeCourse(e.target.value)}>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label>
            <label>Questions<input type="number" required min={1} max={20} value={form.count || ''} onChange={(e) => setForm({ ...form, count: Number(e.target.value) })} /></label>
          </div>
          {form.concepts.length > 0 && <p className="notice">Focus: {form.concepts.join(', ')}</p>}
          <details className="study-details">
            <summary>Quiz options and filters</summary>
            <div className="detail-content">
              <div className="field-grid">
                <label>Difficulty mode<select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}><option value="adaptive">Adaptive difficulty</option><option value="manual">Manual difficulty</option></select></label>
                <label>Feedback<select value={form.feedback} onChange={(e) => setForm({ ...form, feedback: e.target.value })}><option value="immediate">After each answer</option><option value="end">After the quiz</option></select></label>
                {form.mode === 'manual' && <label>Difficulty<select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>}
              </div>
              <fieldset><legend>Question types</legend><div className="choice-grid">{(Object.keys(TYPES) as QuestionType[]).map((type) => <label key={type}><input type="checkbox" checked={form.types.includes(type)} onChange={() => setForm({ ...form, types: toggle(form.types, type) })} />{TYPES[type]}</label>)}</div>{!form.types.length && <p className="hint">Choose at least one type.</p>}</fieldset>
              <fieldset><legend>Topics (optional)</legend><div className="choice-grid">{topics.map((name) => <label key={name}><input type="checkbox" checked={form.concepts.includes(name)} onChange={() => setForm({ ...form, concepts: toggle(form.concepts, name) })} />{name}</label>)}{!topics.length && <p className="hint">No topics available to filter by.</p>}</div></fieldset>
              <fieldset><legend>Documents (optional)</legend><div className="choice-grid">{sources?.docs.map((doc) => <label key={doc.id}><input type="checkbox" checked={form.document_ids.includes(doc.id)} onChange={() => setForm({ ...form, document_ids: toggle(form.document_ids, doc.id) })} />{doc.name}</label>)}</div><p className="hint">Leave this empty to use all course documents.</p></fieldset>
            </div>
          </details>
          {sources && !sources.docs.length && <p className="hint">Add a document to this course first. <Link className="inline-link" to={`/app/courses?${new URLSearchParams({ course: courseId })}`}>Open course</Link></p>}
          {!sources && !error && <p className="hint" role="status">Loading course materials…</p>}
          <button className="button primary" disabled={busy || !sources?.docs.length || !form.types.length}>{busy ? 'Generating questions…' : 'Start quiz'}</button>
          {busy && <p className="hint" role="status">Creating questions from your materials. This can take a moment.</p>}
        </fieldset>
      </form>}
    </div>
  }

  const results = Object.values(quiz.answers)
  const total = quiz.questions.length
  const answered = results.length
  const completed = quiz.status === 'completed'
  const saved = question ? quiz.answers[question.id] : undefined
  const objective = question && ['mcq', 'true_false', 'numerical'].includes(question.type)
  const options = question?.type === 'true_false' ? ['True', 'False'] : question?.options ?? []
  const recommended = quiz.questions.find((item) => item.id === quiz.recommended_id && !item.answered) ?? quiz.questions.find((item) => !item.answered)
  const correctCount = results.filter((item) => item.correct === true).length
  const gradedCount = results.filter((item) => typeof item.correct === 'boolean').length
  return <div className="dashboard-page">
    <header className="page-header"><div><p className="breadcrumb">Quiz</p><h1>{completed ? 'Quiz complete' : 'Practice session'}</h1></div></header>
    {warning && <p className="notice" role="status">{warning}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="quiz-progress"><span>{answered} of {total} answered</span><progress aria-label="Quiz progress" value={answered} max={total} /></div>
    <div className="quiz-layout">
      <section className="panel quiz-card">
        {summary ? <div className="quiz-summary">
          <CheckCircle2 size={30} aria-hidden="true" />
          <h2 ref={panelTitle} tabIndex={-1}>Session results</h2>
          <dl className="review-metrics">
            <div><dt>Auto-graded</dt><dd>{gradedCount ? `${correctCount} / ${gradedCount} correct` : 'None'}</dd></div>
            <div><dt>Written responses</dt><dd>{quiz.questions.filter((item) => !['mcq', 'true_false', 'numerical'].includes(item.type) && !quiz.answers[item.id]?.skipped).length}</dd></div>
            <div><dt>Skipped</dt><dd>{results.filter((item) => item.skipped).length}</dd></div>
          </dl>
          <p className="hint">Select a question to review your answer and the explanation.</p>
          <div className="study-actions"><Link className="button primary" to="/app/revision">Open revision</Link><button className="button ghost" onClick={() => { setQuiz(null); setCurrent(''); setSummary(false); setWarning('') }}>Start another quiz</button></div>
        </div> : question && <>
          <div className="quiz-meta"><span>{question.concept}</span><strong>{TYPES[question.type]}</strong><strong>{question.difficulty}</strong></div>
          <h2 ref={panelTitle} tabIndex={-1}>{question.question}</h2>
          {question.answered ? <>
            <div className="quiz-review" aria-live="polite">
              <strong>{saved?.skipped ? 'Skipped' : saved?.correct === true ? 'Correct' : saved?.correct === false ? 'Incorrect' : 'Answer saved'}</strong>
              {!saved?.skipped && <p className="submitted-answer">Your answer: {saved?.answer}</p>}
              {saved?.self_assessment && <p>Self-assessment: {assessments[saved.self_assessment as keyof typeof assessments]}</p>}
              {question.correct_answer != null && <p><strong>{objective ? 'Correct answer:' : 'Model answer:'}</strong> {question.correct_answer}{question.type === 'numerical' && question.unit ? ` ${question.unit}` : ''}</p>}
              {question.explanation && <p>{question.explanation}</p>}
              {question.formula && <p><strong>Formula:</strong> {question.formula}</p>}
              {!!question.solution_steps?.length && <ol>{question.solution_steps.map((step, index) => <li key={index}>{step}</li>)}</ol>}
              {!completed && form.feedback === 'end' && <p className="hint">Feedback will be available when you finish the quiz.</p>}
            </div>
            <div className="study-actions"><button className="button primary" onClick={() => completed ? setSummary(true) : recommended && move(recommended.id)}>{completed ? 'View results' : 'Next question'} <ArrowRight size={16} aria-hidden="true" /></button></div>
          </> : <>
            {options.length ? <div className="answer-options" role="group" aria-label="Answer choices">{options.map((option) => <button key={option} disabled={busy} className={answer === option ? 'selected' : ''} aria-pressed={answer === option} onClick={() => setAnswer(option)}>{option}</button>)}</div>
              : question.type === 'numerical' ? <label className="written-answer">Numerical answer{question.unit ? ` (${question.unit})` : ''}<input disabled={busy} inputMode="decimal" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Number only" /></label>
                : <label className="written-answer">Your answer<textarea disabled={busy} rows={5} value={answer} onChange={(e) => setAnswer(e.target.value)} /></label>}
            {!objective && <label className="written-answer">Self-assessment (optional)<select disabled={busy} value={assessment} onChange={(e) => setAssessment(e.target.value as typeof assessment)}><option value="">Do not rate my answer</option>{Object.entries(assessments).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
            <div className="study-actions"><button className="button ghost" disabled={busy} onClick={() => submit(true)}>Not sure</button><button className="button primary" disabled={busy || !answer.trim()} onClick={() => submit()}>{busy ? 'Saving…' : 'Submit answer'}</button></div>
          </>}
        </>}
      </section>
      <aside className="panel inspector">
        <span className="panel-kicker">Questions</span>
        <div className="question-nav">{quiz.questions.map((item, index) => <button key={item.id} disabled={busy} className={!summary && item.id === current ? 'selected' : ''} aria-current={!summary && item.id === current ? 'step' : undefined} aria-label={`Question ${index + 1}, ${item.answered ? 'answered' : 'unanswered'}`} onClick={() => { if (item.id !== current || summary) move(item.id) }}>{item.answered ? '✓ ' : ''}{index + 1}</button>)}</div>
        {recommendation && <details className="study-details"><summary>Why this recommendation?</summary><p className="hint">{recommendation.summary}</p><dl><div><dt>Mastery</dt><dd>{Math.round(recommendation.mastery * 100)}%</dd></div><div><dt>Entropy</dt><dd>{recommendation.entropy.toFixed(3)}</dd></div><div><dt>Information gain</dt><dd>{recommendation.information_gain.toFixed(3)}</dd></div><div><dt>Guess / slip</dt><dd>{recommendation.guess} / {recommendation.slip}</dd></div></dl></details>}
      </aside>
    </div>
  </div>
}
