import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../services/api'
import { listStore, putStore, newId } from '../services/localStore'

const TYPES = ['mcq', 'true_false', 'short_answer', 'long_answer', 'conceptual', 'comparison', 'scenario', 'application', 'numerical']

export default function AdaptiveQuiz() {
  const [params] = useSearchParams()
  const [courses, setCourses] = useState<any[]>([])
  const [courseId, setCourseId] = useState(params.get('course') || '')
  const [concepts, setConcepts] = useState<any[]>([])
  const [docs, setDocs] = useState<any[]>([])
  const [form, setForm] = useState({ count: 12, mode: 'adaptive', difficulty: 'medium', feedback: 'immediate', types: ['mcq', 'true_false', 'short_answer', 'numerical'] as string[], concepts: [] as string[], document_ids: [] as string[] })
  const [quiz, setQuiz] = useState<any>(null)
  const [recommendation, setRecommendation] = useState<any>(null)
  const [current, setCurrent] = useState(0)
  const [answer, setAnswer] = useState('')
  const [assessment, setAssessment] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [detail, setDetail] = useState(false)

  useEffect(() => { listStore<any>('courses').then((data) => { setCourses(data); if (!courseId && data[0]) setCourseId(data[0].id) }) }, [])
  useEffect(() => {
    if (!courseId) return
    listStore<any>('concepts').then((data) => setConcepts(data.filter((item) => item.course_id === courseId))).catch(() => setConcepts([]))
    listStore<any>('documents').then((data) => setDocs(data.filter((item) => item.course_id === courseId))).catch(() => setDocs([]))
  }, [courseId])

  const start = async () => {
    setBusy(true); setError('')
    try {
      const course = courses.find((item) => item.id === courseId)
      const documents = (await listStore<any>('documents')).filter((item) => item.course_id === courseId && (!form.document_ids.length || form.document_ids.includes(item.id)))
      const source = documents.map((item) => `${item.filename}\n${item.text || ''}`).join('\n\n')
      const bank = (await listStore<any>('questions')).filter((item) => item.course_id === courseId)
      const attempts = await listStore<any>('attempts')
      const missed = new Set(attempts.filter((item) => item.correct === false).map((item) => item.question_id))
      const revision = bank.filter((item) => missed.has(item.id))
      const { data } = await api.post('/quizzes/prepare', { ...form, course_name: course?.name, source, revision })
      const questions = data.questions.map((item: any) => ({ ...item, id: item.id?.startsWith('q_') ? item.id : newId('q_'), course_id: courseId }))
      for (const question of questions) await putStore('questions', question)
      const quiz = { id: newId('quiz_'), course_id: courseId, status: 'active', feedback: form.feedback, mode: form.mode, difficulty: form.mode === 'manual' ? form.difficulty : null, questions, answers: {}, flagged: [] }
      await putStore('quizzes', quiz)
      setQuiz(quiz)
      setRecommendation(null)
      setCurrent(0)
    } catch (err: any) { setError(err.response?.data?.detail || 'Could not start the quiz') }
    finally { setBusy(false) }
  }

  const question = quiz?.questions?.[current]
  const submit = async (skipped = false) => {
    if (!question) return
    setError('')
    try {
      const masteryRows = (await listStore<any>('mastery')).filter((item) => item.course_id === courseId)
      const mastery = Object.fromEntries(masteryRows.map((item) => [item.concept, item.p_mastery]))
      const unanswered = quiz.questions.filter((item: any) => !quiz.answers[item.id] && item.id !== question.id)
      const { data } = await api.post('/quizzes/grade', { question, answer: skipped ? 'not sure' : answer, self_assessment: assessment || null, mastery, unanswered, mode: quiz.mode, difficulty: quiz.difficulty })
      const next = { ...quiz, answers: { ...quiz.answers, [question.id]: { answer: skipped ? 'not sure' : answer, correct: data.correct, skipped: data.skipped } }, status: unanswered.length ? 'active' : 'completed' }
      if (quiz.feedback === 'immediate' || next.status === 'completed') {
        next.questions = next.questions.map((item: any) => item.id === question.id ? { ...item, answered: true, explanation: data.explanation, correct_answer: data.correct_answer, solution_steps: data.solution_steps, formula: data.formula } : { ...item, answered: Boolean(next.answers[item.id]) })
      }
      await putStore('quizzes', next)
      await putStore('attempts', { id: newId('att_'), question_id: question.id, quiz_id: quiz.id, course_id: courseId, correct: data.correct, created_at: new Date().toISOString() })
      for (const [concept, value] of Object.entries(data.mastery as Record<string, number>)) {
        await putStore('mastery', { id: `${courseId}:${concept}`, course_id: courseId, concept, p_mastery: value, last_review: new Date().toISOString() })
      }
      setQuiz(next); setRecommendation(data.recommendation); setAnswer(''); setAssessment('')
      if (data.recommendation?.question_id) {
        const index = next.questions.findIndex((item: any) => item.id === data.recommendation.question_id)
        if (index >= 0) setCurrent(index)
      }
    } catch (err: any) { setError(err.response?.data?.detail || 'Could not submit') }
  }

  if (!quiz) {
    return <div className="dashboard-page"><header className="page-header"><div><p className="breadcrumb">Adaptive Quiz</p><h1>Configure a session</h1></div></header>
      {error && <div className="form-error">{error}</div>}
      <section className="panel quiz-setup">
        <label>Course<select value={courseId} onChange={(e) => setCourseId(e.target.value)}>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label>
        <label>Questions<input type="number" min={1} max={20} value={form.count} onChange={(e) => setForm({ ...form, count: Number(e.target.value) })} /></label>
        <label>Mode<select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}><option value="adaptive">Adaptive difficulty</option><option value="manual">Manual difficulty</option></select></label>
        {form.mode === 'manual' && <label>Difficulty<select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}><option>easy</option><option>medium</option><option>hard</option></select></label>}
        <label>Feedback<select value={form.feedback} onChange={(e) => setForm({ ...form, feedback: e.target.value })}><option value="immediate">After each answer</option><option value="end">After the quiz</option></select></label>
        <fieldset><legend>Question types</legend><div className="choice-grid">{TYPES.map((type) => <label key={type}><input type="checkbox" checked={form.types.includes(type)} onChange={() => setForm({ ...form, types: form.types.includes(type) ? form.types.filter((item) => item !== type) : [...form.types, type] })} />{type.replaceAll('_', ' ')}</label>)}</div></fieldset>
        <fieldset><legend>Concepts</legend><div className="choice-grid">{concepts.map((concept) => <label key={concept.id}><input type="checkbox" checked={form.concepts.includes(concept.name)} onChange={() => setForm({ ...form, concepts: form.concepts.includes(concept.name) ? form.concepts.filter((item) => item !== concept.name) : [...form.concepts, concept.name] })} />{concept.name}</label>)}{!concepts.length && <p>Upload material to extract concepts. Leaving this empty uses the whole course.</p>}</div></fieldset>
        <fieldset><legend>Documents</legend><div className="choice-grid">{docs.map((doc) => <label key={doc.id}><input type="checkbox" checked={form.document_ids.includes(doc.id)} onChange={() => setForm({ ...form, document_ids: form.document_ids.includes(doc.id) ? form.document_ids.filter((item) => item !== doc.id) : [...form.document_ids, doc.id] })} />{doc.filename}</label>)}</div></fieldset>
        <button className="button primary" disabled={busy || !courseId} onClick={start}>{busy ? 'Generating questions...' : 'Start quiz'}</button>
      </section>
    </div>
  }

  const written = ['short_answer', 'long_answer', 'conceptual', 'comparison', 'scenario', 'application'].includes(question?.type)
  return <div className="dashboard-page"><header className="page-header"><div><p className="breadcrumb">Adaptive Quiz</p><h1>{quiz.status === 'completed' ? 'Quiz complete' : `Question ${current + 1} of ${quiz.questions.length}`}</h1></div></header>
    {error && <div className="form-error">{error}</div>}
    <div className="quiz-layout">
      <section className="panel quiz-card">
        {question && <>
          <div className="quiz-meta"><span>{question.concept}</span><strong>{question.type?.replaceAll('_', ' ')}</strong><strong>{question.difficulty}</strong></div>
          <h2>{question.question}</h2>
          {question.options?.length ? <div className="answer-options">{question.options.map((option: string) => <button key={option} className={answer === option ? 'selected' : ''} onClick={() => setAnswer(option)}>{option}</button>)}</div>
            : question.type === 'true_false' ? <div className="answer-options">{['True', 'False'].map((option) => <button key={option} className={answer === option ? 'selected' : ''} onClick={() => setAnswer(option)}>{option}</button>)}</div>
            : question.type === 'numerical' ? <label className="written-answer">Final numerical answer<input inputMode="decimal" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Number only" /></label>
            : <label className="written-answer">Your answer<textarea rows={written ? 7 : 4} value={answer} onChange={(e) => setAnswer(e.target.value)} /></label>}
          {written && <div className="choice-grid">{['correct', 'partial', 'incorrect'].map((item) => <button key={item} className={assessment === item ? 'button primary' : 'button ghost'} onClick={() => setAssessment(item)}>{item}</button>)}</div>}
          <div className="modal-actions"><button className="button ghost" onClick={() => setCurrent(Math.max(0, current - 1))}>Previous</button><button className="button ghost" onClick={() => setCurrent(Math.min(quiz.questions.length - 1, current + 1))}>Next</button><button className="button ghost" onClick={() => submit(true)}>Not sure</button><button className="button primary" disabled={question.answered || (!answer && !assessment)} onClick={() => submit(false)}>Submit</button></div>
          {question.explanation && <div className="answer-feedback"><span>{question.explanation}</span></div>}
          {question.solution_steps?.length > 0 && <ol>{question.solution_steps.map((step: string) => <li key={step}>{step}</li>)}</ol>}
        </>}
      </section>
      <aside className="panel inspector">
        <span className="panel-kicker">Questions</span>
        <div className="question-nav">{quiz.questions.map((item: any, index: number) => <button key={item.id} className={index === current ? 'selected' : ''} onClick={() => setCurrent(index)}>{item.answered ? '●' : '○'} {index + 1}</button>)}</div>
        {recommendation && <><h3>{recommendation.summary}</h3><button className="button ghost" onClick={() => setDetail((value) => !value)}>{detail ? 'Hide calculation' : 'Show calculation'}</button>{detail && <dl><div><dt>Mastery</dt><dd>{Math.round(recommendation.mastery * 100)}%</dd></div><div><dt>Entropy</dt><dd>{recommendation.entropy.toFixed(3)}</dd></div><div><dt>Information gain</dt><dd>{recommendation.information_gain.toFixed(3)}</dd></div><div><dt>Guess / slip</dt><dd>{recommendation.guess} / {recommendation.slip}</dd></div></dl>}</>}
      </aside>
    </div>
  </div>
}
