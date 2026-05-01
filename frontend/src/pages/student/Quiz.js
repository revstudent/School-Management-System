import React, { useState, useEffect, useRef, useCallback } from 'react';
import API from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import '../../styles/quiz.css';

export default function StudentQuiz() {
  const { user } = useAuth();
  const [tab, setTab] = useState('list');
  const [quizzes, setQuizzes] = useState([]);
  const [results, setResults] = useState([]);
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [activeTab, setActiveTab] = useState('available');
  const [loading, setLoading] = useState(true); // ✅ NEW: loading state

  const [answers, setAnswers] = useState({});
  const [currentQ, setCurrentQ] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [quizStartTime, setQuizStartTime] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);
  const [personalInfo, setPersonalInfo] = useState({
    name: user?.full_name || '',
    class: user?.class || '',
    section: user?.section || '',
    roll: user?.roll_number || ''
  });
  const [infoConfirmed, setInfoConfirmed] = useState(false);
  const [recoveryFound, setRecoveryFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const timerRef = useRef(null);
  const autoSaveRef = useRef(null);

  useEffect(() => {
    fetchQuizzes();
    fetchResults();
  }, []);

  // ✅ FIX: Correct endpoint + proper error handling + loading state
  const fetchQuizzes = async () => {
    setLoading(true);
    try {
      const r = await API.get('/quiz/student');
      const data = Array.isArray(r.data) ? r.data : [];
      // ✅ FIX: Ensure questions is always a parsed array, never a string
      const parsed = data.map(q => ({
        ...q,
        questions: Array.isArray(q.questions)
          ? q.questions
          : (() => { try { return JSON.parse(q.questions || '[]'); } catch { return []; } })()
      }));
      setQuizzes(parsed);
    } catch (err) {
      console.error('Failed to fetch quizzes:', err);
      setQuizzes([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchResults = async () => {
    try {
      const r = await API.get('/quiz/student/my-results');
      setResults(Array.isArray(r.data) ? r.data : []);
    } catch (err) {
      console.error('Failed to fetch results:', err);
      setResults([]);
    }
  };

  const saveProgress = useCallback(async (quizId, ans, qIdx, tLeft) => {
    try {
      await API.post(`/quiz/${quizId}/save-progress`, {
        answers: ans, currentQuestion: qIdx, timeRemaining: tLeft
      });
    } catch {}
  }, []);

  // ✅ FIX: resetQuizState defined before use
  const resetQuizState = () => {
    setInfoConfirmed(false);
    setActiveQuiz(null);
    setAnswers({});
    setCurrentQ(0);
    setSubmitted(false);
    setSubmissionResult(null);
    setQuizStartTime(null);
    clearInterval(timerRef.current);
    clearInterval(autoSaveRef.current);
  };

  const startQuiz = async (quiz) => {
    // ✅ FIX: Safely check for progress — route may not exist, that's OK
    try {
      const progressR = await API.get(`/quiz/${quiz.id}/progress`);
      if (progressR.data?.found && progressR.data?.lastSaved) {
        const lastSavedAgo = Math.floor(Date.now() / 1000) - progressR.data.lastSaved;
        if (lastSavedAgo < 7200) {
          setRecoveryFound({ ...progressR.data, quiz });
          return;
        }
      }
    } catch {
      // Progress route doesn't exist — silently continue to start quiz
    }

    // ✅ FIX: Ensure questions is a parsed array before setting active quiz
    const quizWithParsedQuestions = {
      ...quiz,
      questions: Array.isArray(quiz.questions)
        ? quiz.questions
        : (() => { try { return JSON.parse(quiz.questions || '[]'); } catch { return []; } })()
    };

    setActiveQuiz(quizWithParsedQuestions);
    setAnswers({});
    setCurrentQ(0);
    setTimeLeft(quiz.timer * 60);
    setQuizStartTime(null);
    setSubmitted(false);
    setSubmissionResult(null);
    setInfoConfirmed(false);
    setTab('take');
  };

  const resumeQuiz = (recovery) => {
    const quiz = recovery.quiz;
    const quizWithParsedQuestions = {
      ...quiz,
      questions: Array.isArray(quiz.questions)
        ? quiz.questions
        : (() => { try { return JSON.parse(quiz.questions || '[]'); } catch { return []; } })()
    };
    setActiveQuiz(quizWithParsedQuestions);
    setAnswers(recovery.answers || {});
    setCurrentQ(recovery.currentQuestion || 0);
    setTimeLeft(recovery.timeRemaining || quiz.timer * 60);
    setQuizStartTime(Date.now());
    setSubmitted(false);
    setSubmissionResult(null);
    setRecoveryFound(false);
    setInfoConfirmed(true);
    setTab('take');
  };

  useEffect(() => {
    if (tab !== 'take' || !infoConfirmed || submitted || !activeQuiz) return;
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    clearInterval(autoSaveRef.current);
    autoSaveRef.current = setInterval(() => {
      setAnswers(currentAnswers => {
        setTimeLeft(currentTime => {
          setCurrentQ(currentQIdx => {
            saveProgress(activeQuiz.id, currentAnswers, currentQIdx, currentTime);
            return currentQIdx;
          });
          return currentTime;
        });
        return currentAnswers;
      });
    }, 10000);

    return () => { clearInterval(timerRef.current); clearInterval(autoSaveRef.current); };
  }, [tab, infoConfirmed, submitted, activeQuiz]);

  const handleAnswer = (qId, value) => {
    setAnswers(prev => ({ ...prev, [qId]: value }));
  };

  const handleMatchAnswer = (qId, left, right) => {
    setAnswers(prev => ({ ...prev, [qId]: { ...(prev[qId] || {}), [left]: right } }));
  };

  const handleSubmit = async (auto = false) => {
    if (submitting) return;
    if (!auto && !window.confirm('Submit quiz? You cannot change answers after submission.')) return;
    setSubmitting(true);
    clearInterval(timerRef.current);
    clearInterval(autoSaveRef.current);

    const timeTaken = quizStartTime
      ? Math.floor((Date.now() - quizStartTime) / 1000)
      : (activeQuiz.timer * 60) - timeLeft;

    const questions = activeQuiz.questions || [];
    const answersArray = questions.map(q => answers[q.id] ?? '');

    try {
      const r = await API.post(`/quiz/${activeQuiz.id}/submit`, {
        answers: answersArray,
        time_taken: timeTaken
      });

      setSubmissionResult({
        obtained_marks: r.data.obtained_marks,
        total_marks: r.data.total_marks,
        percentage: r.data.percentage,
      });
      setSubmitted(true);
      fetchResults();
    } catch (err) {
      if (err.response?.data?.message === 'Already submitted') {
        setSubmitted(true);
        alert('This quiz was already submitted.');
      } else {
        alert('Submit failed: ' + (err.response?.data?.message || err.message) + '. Your progress is saved.');
        saveProgress(activeQuiz.id, answers, currentQ, timeLeft);
      }
    } finally { setSubmitting(false); }
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const answeredCount = activeQuiz ? Object.keys(answers).filter(k => {
    const q = activeQuiz.questions?.find(q => String(q.id) === String(k));
    if (!q) return false;
    const a = answers[k];
    if (q.type === 'Match') return a && Object.keys(a).length > 0;
    return a !== undefined && a !== '';
  }).length : 0;

  // ── QUIZ LIST ──────────────────────────────────────────────────────────
  if (tab === 'list') {
    return (
      <div className="student-quiz-page">
        {recoveryFound && (
          <div className="modal-overlay">
            <div className="modal-box recovery-modal">
              <div style={{ fontSize: 48 }}>🔄</div>
              <h3>Resume Your Quiz?</h3>
              <p>We found saved progress for <strong>{recoveryFound.quiz?.title}</strong>.</p>
              <p style={{ fontSize: 13, color: '#64748b' }}>Your answers were auto-saved. You can continue from where you left off.</p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 16 }}>
                <button className="btn-ghost" onClick={() => setRecoveryFound(false)}>Start Fresh</button>
                <button className="btn-primary" onClick={() => resumeQuiz(recoveryFound)}>▶️ Resume Quiz</button>
              </div>
            </div>
          </div>
        )}

        <div className="quiz-tabs">
          <button className={activeTab === 'available' ? 'active' : ''} onClick={() => setActiveTab('available')}>🧠 Available Quizzes</button>
          <button className={activeTab === 'submissions' ? 'active' : ''} onClick={() => setActiveTab('submissions')}>📋 My Submissions</button>
        </div>

        {activeTab === 'available' && (
          <div className="quiz-cards">
            {/* ✅ NEW: Show loading spinner while fetching */}
            {loading ? (
              <div className="empty-state">
                <div style={{ fontSize: 48 }}>⏳</div>
                <h3>Loading quizzes...</h3>
              </div>
            ) : quizzes.length === 0 ? (
              <div className="empty-state">
                <div style={{ fontSize: 48 }}>🧠</div>
                <h3>No quizzes available yet</h3>
                <p>Your teacher will post quizzes here once they are published for your class.</p>
              </div>
            ) : quizzes.map(q => (
              <div key={q.id} className="quiz-card student-card">
                <div className="quiz-card-header">
                  <div>
                    <h3>{q.title}</h3>
                    <div className="quiz-meta">
                      <span>📚 {q.subject}</span>
                      <span>⏱ {q.timer} min</span>
                      <span>📊 {q.max_marks} marks</span>
                      {q.difficulty && <span className={`diff-tag ${q.difficulty}`}>{q.difficulty}</span>}
                    </div>
                  </div>
                  {q.attempted ? (
                    <div className="attempted-badge">✅ Submitted</div>
                  ) : (
                    <button className="btn-primary" onClick={() => startQuiz(q)}>
                      Take Quiz
                    </button>
                  )}
                </div>
                {q.deadline && (
                  <div className="deadline-bar">⏰ Deadline: {new Date(q.deadline * 1000).toLocaleDateString()}</div>
                )}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'submissions' && (
          <div className="submissions-grid">
            {results.length === 0 ? (
              <div className="empty-state"><div style={{ fontSize: 48 }}>📋</div><h3>No submissions yet</h3></div>
            ) : results.map(r => (
              <div key={r.id} className="submission-card">
                <div className="sub-header">
                  <h3>{r.title}</h3>
                  <span className={`score-pill ${r.percentage >= 80 ? 'high' : r.percentage >= 50 ? 'mid' : 'low'}`}>
                    {Math.round(r.percentage || 0)}%
                  </span>
                </div>
                <div className="sub-meta">
                  <span>📚 {r.subject}</span>
                  <span>📊 {r.obtained_marks}/{r.total_marks}</span>
                  <span>🕐 {r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : '—'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ── TAKING QUIZ ──────────────────────────────────────────────────────────
  if (tab === 'take' && activeQuiz) {
    const questions = activeQuiz.questions || [];
    const q = questions[currentQ];

    if (!infoConfirmed) {
      return (
        <div className="quiz-info-screen">
          <div className="quiz-info-card">
            <div style={{ fontSize: 48, textAlign: 'center' }}>📝</div>
            <h2>Confirm Your Details</h2>
            <p style={{ color: '#64748b', textAlign: 'center' }}>Please verify your information before starting the quiz</p>
            <div className="info-form">
              <div className="form-group">
                <label>Full Name *</label>
                <input value={personalInfo.name} onChange={e => setPersonalInfo({ ...personalInfo, name: e.target.value })} placeholder="Your full name" />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Class *</label>
                  <input value={personalInfo.class} onChange={e => setPersonalInfo({ ...personalInfo, class: e.target.value })} placeholder="e.g. 10" />
                </div>
                <div className="form-group">
                  <label>Section</label>
                  <input value={personalInfo.section} onChange={e => setPersonalInfo({ ...personalInfo, section: e.target.value })} placeholder="e.g. A" />
                </div>
              </div>
              <div className="form-group">
                <label>Roll Number</label>
                <input value={personalInfo.roll} onChange={e => setPersonalInfo({ ...personalInfo, roll: e.target.value })} placeholder="Your roll number" />
              </div>
            </div>
            <div className="quiz-info-meta">
              <div><strong>Quiz:</strong> {activeQuiz.title}</div>
              <div><strong>Subject:</strong> {activeQuiz.subject}</div>
              <div><strong>Questions:</strong> {questions.length}</div>
              <div><strong>Max Marks:</strong> {activeQuiz.max_marks}</div>
              <div><strong>Time Limit:</strong> {activeQuiz.timer} minutes</div>
              <div><strong>Difficulty:</strong> {activeQuiz.difficulty}</div>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button className="btn-ghost" onClick={() => { setTab('list'); resetQuizState(); }}>← Back</button>
              <button
                className="btn-primary"
                disabled={!personalInfo.name || !personalInfo.class}
                onClick={() => {
                  setQuizStartTime(Date.now());
                  setInfoConfirmed(true);
                }}
              >
                ▶️ Start Quiz
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (submitted && submissionResult) {
      const pct = Math.round(submissionResult.percentage || 0);
      return (
        <div className="quiz-result-screen">
          <div className="result-card">
            <div className="result-emoji">{pct >= 80 ? '🎉' : pct >= 50 ? '👍' : '📚'}</div>
            <h2>{pct >= 80 ? 'Excellent!' : pct >= 50 ? 'Good Job!' : 'Keep Practicing!'}</h2>
            <div className="big-score">
              {submissionResult.obtained_marks}<span>/{submissionResult.total_marks}</span>
            </div>
            <div className={`score-pill big ${pct >= 80 ? 'high' : pct >= 50 ? 'mid' : 'low'}`}>{pct}%</div>
            <button
              className="btn-primary"
              onClick={() => { resetQuizState(); setTab('list'); fetchResults(); }}
            >
              ← Back to Quizzes
            </button>
          </div>
        </div>
      );
    }

    if (!q) return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <h3>Quiz complete!</h3>
        <button className="btn-primary" onClick={() => handleSubmit()}>Submit</button>
      </div>
    );

    const timerPct = (timeLeft / (activeQuiz.timer * 60)) * 100;
    const timerColor = timeLeft < 60 ? '#ef4444' : timeLeft < 300 ? '#f59e0b' : '#10b981';

    return (
      <div className="quiz-taking-screen">
        <div className="quiz-taking-header">
          <div className="quiz-taking-title">
            <h3>{activeQuiz.title}</h3>
            <span>{answeredCount}/{questions.length} answered</span>
          </div>
          <div className="timer-display" style={{ color: timerColor, borderColor: timerColor }}>
            ⏱ {formatTime(timeLeft)}
            <div className="timer-bar" style={{ background: timerColor, width: `${timerPct}%` }} />
          </div>
          <button className="btn-danger btn-sm" onClick={() => handleSubmit()} disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit Quiz'}
          </button>
        </div>

        <div className="question-nav">
          {questions.map((_, i) => (
            <button key={i}
              className={`qnav-btn ${i === currentQ ? 'current' : answers[String(questions[i].id)] !== undefined ? 'answered' : ''}`}
              onClick={() => setCurrentQ(i)}
            >{i + 1}</button>
          ))}
        </div>

        <div className="question-card fade-in" key={currentQ}>
          <div className="q-header">
            <span className="qtype-badge">{q.type}</span>
            <span className="qmarks">{q.marks} mark{q.marks !== 1 ? 's' : ''}</span>
            <span className="qnum">Q{currentQ + 1} of {questions.length}</span>
          </div>
          <p className="q-text">{q.text}</p>

          {q.type === 'MCQ' && (
            <div className="options-list">
              {(q.options || []).map((opt, oi) => (
                <label key={oi} className={`option-item ${answers[q.id] === opt ? 'selected' : ''}`}>
                  <input type="radio" name={`q-${q.id}`} checked={answers[q.id] === opt} onChange={() => handleAnswer(q.id, opt)} />
                  <span className="option-letter">{String.fromCharCode(65 + oi)}</span>
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          )}

          {q.type === 'FillUp' && (
            <div className="fillup-input">
              <input type="text" value={answers[q.id] || ''} onChange={e => handleAnswer(q.id, e.target.value)}
                placeholder="Type your answer here..." autoFocus />
            </div>
          )}

          {q.type === 'TrueFalse' && (
            <div className="tf-options">
              {['True', 'False'].map(v => (
                <label key={v} className={`tf-option ${answers[q.id] === v ? 'selected' : ''}`}>
                  <input type="radio" checked={answers[q.id] === v} onChange={() => handleAnswer(q.id, v)} />
                  {v === 'True' ? '✅' : '❌'} {v}
                </label>
              ))}
            </div>
          )}

          {q.type === 'Match' && (
            <div className="match-container">
              <div className="match-instructions">Select the correct match for each item on the left:</div>
              {(q.pairs || []).map(([left, right], pi) => (
                <div key={pi} className="match-row">
                  <div className="match-left">{left}</div>
                  <span>→</span>
                  <select className="match-select"
                    value={(answers[q.id] || {})[left] || ''}
                    onChange={e => handleMatchAnswer(q.id, left, e.target.value)}>
                    <option value="">Select...</option>
                    {(q.pairs || []).map(([, r]) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}

          <div className="q-navigation">
            <button className="btn-ghost" disabled={currentQ === 0} onClick={() => setCurrentQ(c => c - 1)}>← Prev</button>
            <button className={`mark-btn ${answers[q.id] ? 'answered' : ''}`}>
              {answers[q.id] ? '✓ Answered' : '○ Not answered'}
            </button>
            {currentQ < questions.length - 1 ? (
              <button className="btn-primary" onClick={() => setCurrentQ(c => c + 1)}>Next →</button>
            ) : (
              <button className="btn-success" onClick={() => handleSubmit()} disabled={submitting}>
                {submitting ? 'Submitting...' : '✓ Submit Quiz'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}