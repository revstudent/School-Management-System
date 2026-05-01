import React, { useState, useEffect, useRef } from 'react';
import API from '../../utils/api';
import '../../styles/quiz.css';

const STEPS = ['Setup', 'Upload', 'Topics', 'Config', 'Generate', 'Review', 'Publish'];
const DIFFICULTIES = ['easy', 'medium', 'hard'];
const QTYPES = ['MCQ', 'FillUp', 'Match', 'TrueFalse'];
const CLASSES = ['6', '7', '8', '9', '10', '11', '12'];
const SECTIONS = ['A', 'B', 'C', 'D', 'E'];
const BADGES = [
  { name: 'Star Performer', icon: '⭐', color: '#f59e0b' },
  { name: 'Perfect Score', icon: '💯', color: '#10b981' },
  { name: 'Quick Thinker', icon: '⚡', color: '#6366f1' },
  { name: 'Top Scorer', icon: '🏆', color: '#ec4899' },
  { name: 'Most Improved', icon: '📈', color: '#14b8a6' },
  { name: 'Excellent Work', icon: '🌟', color: '#f97316' },
];

export default function TeacherQuiz() {
  const [tab, setTab] = useState('list');
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [ollamaStatus, setOllamaStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [notif, setNotif] = useState('');
  const [generatingStatus, setGeneratingStatus] = useState('');
  const pollRef = useRef(null);

  // Preview modal
  const [previewQuiz, setPreviewQuiz] = useState(null);
  const [previewQuestions, setPreviewQuestions] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(false);  // ✅ NEW
  const [previewCurrentQ, setPreviewCurrentQ] = useState(0);    // ✅ NEW

  // Wizard state
  const [setup, setSetup] = useState({ title: '', class: '', section: '', subject: '' });
  const [chapters, setChapters] = useState([]);
  const [expandedChapter, setExpandedChapter] = useState(null);
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [difficulty, setDifficulty] = useState('medium');
  const [maxMarks, setMaxMarks] = useState(20);
  const [pattern, setPattern] = useState({ MCQ: 5, FillUp: 3, Match: 1, TrueFalse: 0 });
  const [timerMin, setTimerMin] = useState(30);
  const [questions, setQuestions] = useState([]);
  const [editingQ, setEditingQ] = useState(null);
  const [badgeModal, setBadgeModal] = useState(null);
  const [filename, setFilename] = useState('');
  const fileRef = useRef();

  // Targeting for publish step
  const [target, setTarget] = useState({ class: '', section: '', subject: '' });

  useEffect(() => {
    fetchQuizzes();
    API.get('/quiz/ollama-status').then(r => setOllamaStatus(r.data)).catch(() => {});
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const fetchQuizzes = async () => {
    try {
      const r = await API.get('/quiz/teacher');
      setQuizzes(Array.isArray(r.data) ? r.data : []);
    } catch {}
  };

  const totalPatternQ = () => Object.values(pattern).reduce((a, b) => a + Number(b), 0);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFilename(file.name);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('textbook', file);
      const r = await API.post('/quiz/parse-textbook', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setChapters(r.data.chapters || []);
      setStep(2);
    } catch (err) {
      alert('Failed to parse file: ' + (err.response?.data?.message || err.message));
    } finally { setLoading(false); }
  };

  const toggleTopic = (topic) => {
    setSelectedTopics(prev =>
      prev.includes(topic) ? prev.filter(t => t !== topic) : [...prev, topic]
    );
  };

  // Generate questions with polling
  const handleGenerate = async () => {
    if (!selectedTopics.length) return alert('Select at least one topic');
    setGeneratingStatus('Starting generation...');
    setStep(4);
    try {
      const r = await API.post('/quiz/generate-questions', {
        topics: selectedTopics, difficulty, totalMarks: maxMarks, pattern,
        title: setup.title || `${setup.subject} Quiz`,
        subject: setup.subject, class: setup.class,
      });

      const paperId = r.data.paperId;
      if (!paperId) throw new Error('No paper ID returned from server');
      setGeneratingStatus('Questions are being generated...');
      let attempts = 0;

      pollRef.current = setInterval(async () => {
        attempts++;
        if (attempts > 120) {  // 120 × 5s = 10 minutes
          clearInterval(pollRef.current); pollRef.current = null;
          alert('⏱ Generation timed out. Please try again.');
          setStep(3); setGeneratingStatus(''); return;
        }
        try {
          const statusRes = await API.get(`/quiz/paper-status/${paperId}`);
          const status = statusRes.data.status;
          if (status === 'completed') {
            clearInterval(pollRef.current); pollRef.current = null;
            const paperRes = await API.get(`/quiz/paper/${paperId}`);
            const fetchedQuestions = paperRes.data.questions || [];
            setQuestions(fetchedQuestions);
            showNotif(`✨ ${fetchedQuestions.length} questions generated!`);
            setStep(5); setGeneratingStatus('');
          } else if (status === 'failed') {
            clearInterval(pollRef.current); pollRef.current = null;
            alert('❌ Generation failed. Please try again.');
            setStep(3); setGeneratingStatus('');
          } else {
            setGeneratingStatus(`Working... (${attempts * 5}s elapsed)`);
          }
        } catch (e) { console.warn('Poll error:', e.message); }
      }, 5000);

    } catch (err) {
      alert('Generation failed: ' + (err.response?.data?.message || err.message));
      setStep(3); setGeneratingStatus('');
    }
  };

  const totalQMarks = () => questions.reduce((s, q) => s + (q.marks || 0), 0);

  const updateQuestion = (idx, field, value) => {
    setQuestions(prev => prev.map((q, i) => i === idx ? { ...q, [field]: value } : q));
  };

  const removeQuestion = (idx) => {
    if (totalQMarks() - questions[idx].marks < maxMarks ||
      window.confirm('Removing this will go under max marks. Continue?'))
      setQuestions(prev => prev.filter((_, i) => i !== idx));
  };

  const addManualQuestion = (type) => {
    const remaining = maxMarks - totalQMarks();
    if (remaining <= 0) return alert('⚠️ Max marks limit reached!');
    const marks = Math.min(type === 'Match' ? 4 : 2, remaining);
    setQuestions(prev => [...prev, {
      id: Date.now(), type, marks, text: '',
      ...(type === 'MCQ' ? { options: ['', '', '', ''], answer: '' } : {}),
      ...(type === 'FillUp' ? { answer: '' } : {}),
      ...(type === 'TrueFalse' ? { answer: 'True' } : {}),
      ...(type === 'Match' ? { pairs: [['', ''], ['', ''], ['', ''], ['', '']] } : {}),
    }]);
  };

  // Save as draft
  const saveDraft = async () => {
    if (!setup.class || !setup.subject) return alert('Fill in class and subject in Step 1');
    setLoading(true);
    try {
      await API.post('/quiz', {
        title: setup.title || `${setup.subject} Quiz`,
        subject: setup.subject, class: setup.class, section: setup.section,
        timer: timerMin, maxMarks, difficulty,
        questions, question_pattern: pattern, status: 'draft'
      });
      showNotif('💾 Quiz saved as draft');
      setTab('list'); fetchQuizzes(); resetWizard();
    } catch (err) {
      alert(err.response?.data?.message || 'Save failed');
    } finally { setLoading(false); }
  };

  // Publish with class/section/subject targeting
  const publishWithTarget = async () => {
    const publishClass   = target.class   || setup.class;
    const publishSection = target.section || setup.section;
    const publishSubject = target.subject || setup.subject;

    if (!publishClass || !publishSubject)
      return alert('Please select a Class and Subject to target students.');

    setLoading(true);
    try {
      await API.post('/quiz', {
        title: setup.title || `${publishSubject} Quiz`,
        subject: publishSubject,
        class: publishClass,
        section: publishSection,
        timer: timerMin, maxMarks, difficulty,
        questions, question_pattern: pattern,
        status: 'published',
        target_class: publishClass,
        target_section: publishSection,
        target_subject: publishSubject,
      });
      showNotif(`🚀 Published to Class ${publishClass}${publishSection ? '-' + publishSection : ''} (${publishSubject})! Students notified.`);
      setTab('list'); fetchQuizzes(); resetWizard();
    } catch (err) {
      alert(err.response?.data?.message || 'Publish failed');
    } finally { setLoading(false); }
  };

  const resetWizard = () => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
    setStep(0); setSetup({ title: '', class: '', section: '', subject: '' });
    setChapters([]); setSelectedTopics([]); setDifficulty('medium');
    setMaxMarks(20); setPattern({ MCQ: 5, FillUp: 3, Match: 1, TrueFalse: 0 });
    setTimerMin(30); setQuestions([]); setFilename('');
    setGeneratingStatus(''); setTarget({ class: '', section: '', subject: '' });
  };

  const showNotif = (msg) => { setNotif(msg); setTimeout(() => setNotif(''), 5000); };

  const openAnalytics = async (quiz) => {
    setSelectedQuiz(quiz); setTab('analytics');
    try { const r = await API.get(`/quiz/${quiz.id}/analytics`); setAnalytics(r.data); } catch {}
  };

  // ✅ FIXED: now calls /quiz/:id/preview which reads from the quizzes table
  const openPreview = async (quiz) => {
    setPreviewQuiz(quiz);
    setPreviewQuestions([]);
    setPreviewCurrentQ(0);
    setPreviewLoading(true);
    try {
      const r = await API.get(`/quiz/${quiz.id}/preview`);
      if (r.data?.success && r.data?.quiz) {
        const qs = r.data.quiz.questions || [];
        // Ensure questions is always a parsed array
        const parsed = Array.isArray(qs)
          ? qs
          : (() => { try { return JSON.parse(qs); } catch { return []; } })();
        setPreviewQuestions(parsed);
      } else {
        setPreviewQuestions([]);
      }
    } catch (err) {
      console.error('Preview error:', err);
      alert('Could not load quiz preview: ' + (err.response?.data?.message || err.message));
      setPreviewQuiz(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  // Delete published quiz from quizzes table
  const deleteQuiz = async (id) => {
    if (!window.confirm('Delete this quiz? This cannot be undone.')) return;
    try {
      await API.delete(`/quiz/${id}`);
      showNotif('🗑 Quiz deleted.');
      fetchQuizzes();
    } catch (err) { alert(err.response?.data?.message || 'Delete failed'); }
  };

  // Publish a draft from the list card
  const publishQuiz = async (quiz) => {
    if (!window.confirm(`Publish "${quiz.title}" to students now?`)) return;
    try {
      await API.put(`/quiz/${quiz.id}/publish`);
      showNotif('🚀 Published! Students notified.');
      setPreviewQuiz(null); fetchQuizzes();
    } catch (err) { alert(err.response?.data?.message || 'Publish failed'); }
  };

  const awardBadge = async (subId, badge) => {
    try {
      await API.post(`/quiz/submissions/${subId}/badge`, {
        badge_name: badge.name, badge_icon: badge.icon, badge_color: badge.color,
        reason: `Excellent performance in ${selectedQuiz?.title}`
      });
      showNotif(`🏆 Badge "${badge.name}" awarded!`);
      setBadgeModal(null); openAnalytics(selectedQuiz);
    } catch (err) { alert(err.response?.data?.message || 'Failed'); }
  };

  // ── Type badge color helper ─────────────────────────────────
  const TYPE_COLOR = {
    MCQ:       '#3b82f6',
    FillUp:    '#8b5cf6',
    TrueFalse: '#10b981',
    Match:     '#f59e0b',
  };

  return (
    <div className="quiz-teacher-page">
      {notif && <div className="quiz-notif">{notif}</div>}

      {/* ── Badge Modal ──────────────────────────────────────── */}
      {badgeModal && (
        <div className="modal-overlay" onClick={() => setBadgeModal(null)}>
          <div className="modal-box badge-modal" onClick={e => e.stopPropagation()}>
            <h3>Award Badge to {badgeModal.student_name}</h3>
            <p>Score: {badgeModal.obtained_marks}/{badgeModal.total_marks} ({Math.round(badgeModal.percentage)}%)</p>
            <div className="badge-grid">
              {BADGES.map(b => (
                <button key={b.name} className="badge-option" style={{ borderColor: b.color }}
                  onClick={() => awardBadge(badgeModal.id, b)}>
                  <span style={{ fontSize: 28 }}>{b.icon}</span>
                  <span>{b.name}</span>
                </button>
              ))}
            </div>
            <button className="btn-ghost" onClick={() => setBadgeModal(null)}>Cancel</button>
          </div>
        </div>
      )}

      {/* ── Preview Modal ✅ FULLY FIXED ─────────────────────── */}
      {previewQuiz && (
        <div
          className="modal-overlay"
          onClick={() => { setPreviewQuiz(null); setPreviewCurrentQ(0); }}
        >
          <div
            className="modal-box"
            style={{ maxWidth: 680, maxHeight: '88vh', overflowY: 'auto', padding: 0, borderRadius: 16 }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{
              background: 'linear-gradient(135deg, #1e3a8a, #2563eb, #0ea5e9)',
              borderRadius: '16px 16px 0 0', padding: '20px 24px',
              position: 'relative',
            }}>
              <button
                onClick={() => { setPreviewQuiz(null); setPreviewCurrentQ(0); }}
                style={{
                  position: 'absolute', top: 14, right: 14,
                  background: 'rgba(255,255,255,0.2)', border: 'none',
                  borderRadius: '50%', width: 32, height: 32,
                  color: '#fff', fontSize: 16, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >✕</button>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)', fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 5 }}>
                👁 Quiz Preview
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#fff', marginBottom: 10 }}>
                {previewQuiz.title}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[
                  ['📚', previewQuiz.subject],
                  ['🏫', `Class ${previewQuiz.class}${previewQuiz.section ? '-' + previewQuiz.section : ''}`],
                  ['📊', `${previewQuiz.max_marks} marks`],
                  ['⏱', `${previewQuiz.timer} min`],
                  ['❓', `${previewQuestions.length} questions`],
                ].filter(([, v]) => v).map(([icon, val]) => (
                  <span key={val} style={{
                    background: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.3)',
                    borderRadius: 20, padding: '3px 10px', fontSize: 12, color: '#fff',
                  }}>{icon} {val}</span>
                ))}
              </div>
            </div>

            {/* Body */}
            <div style={{ padding: 24 }}>

              {/* Loading spinner */}
              {previewLoading && (
                <div style={{ textAlign: 'center', padding: '40px 0' }}>
                  <div style={{
                    width: 36, height: 36, margin: '0 auto 12px',
                    border: '3px solid #e2e8f0', borderTop: '3px solid #2563eb',
                    borderRadius: '50%', animation: 'spin 0.7s linear infinite',
                  }} />
                  <p style={{ color: '#64748b', fontSize: 14 }}>Loading questions…</p>
                </div>
              )}

              {/* No questions */}
              {!previewLoading && previewQuestions.length === 0 && (
                <p style={{ color: '#94a3b8', textAlign: 'center', padding: '32px 0', fontSize: 15 }}>
                  📭 No questions found in this quiz.
                </p>
              )}

              {/* Question navigator pills */}
              {!previewLoading && previewQuestions.length > 0 && (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 20 }}>
                    {previewQuestions.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setPreviewCurrentQ(i)}
                        style={{
                          width: 34, height: 34, borderRadius: 8, cursor: 'pointer',
                          border: i === previewCurrentQ ? '2px solid #2563eb' : '1.5px solid #e2e8f0',
                          background: i === previewCurrentQ ? '#dbeafe' : '#f8fafc',
                          color: i === previewCurrentQ ? '#1d4ed8' : '#475569',
                          fontWeight: i === previewCurrentQ ? 700 : 500,
                          fontSize: 13,
                        }}
                      >{i + 1}</button>
                    ))}
                  </div>

                  {/* Current question card */}
                  {(() => {
                    const q = previewQuestions[previewCurrentQ];
                    if (!q) return null;
                    return (
                      <div style={{
                        border: '1.5px solid #e2e8f0', borderRadius: 12,
                        overflow: 'hidden', marginBottom: 20,
                      }}>
                        {/* Card header */}
                        <div style={{
                          background: '#f8fafc', padding: '10px 16px',
                          borderBottom: '1px solid #e2e8f0',
                          display: 'flex', alignItems: 'center', gap: 10,
                        }}>
                          <span style={{
                            background: TYPE_COLOR[q.type] || '#64748b',
                            color: '#fff', borderRadius: 6,
                            padding: '2px 10px', fontSize: 11, fontWeight: 700,
                          }}>{q.type}</span>
                          <span style={{ fontSize: 13, color: '#64748b' }}>
                            Q{previewCurrentQ + 1} of {previewQuestions.length}
                          </span>
                          <span style={{
                            marginLeft: 'auto', fontSize: 13, fontWeight: 700,
                            color: TYPE_COLOR[q.type] || '#64748b',
                          }}>{q.marks} mark{q.marks !== 1 ? 's' : ''}</span>
                        </div>

                        {/* Card body */}
                        <div style={{ padding: '16px 18px 20px' }}>
                          <p style={{ fontSize: 15, fontWeight: 600, color: '#0f172a', lineHeight: 1.6, margin: '0 0 16px' }}>
                            {q.text}
                          </p>

                          {/* MCQ */}
                          {q.type === 'MCQ' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                              {(q.options || []).map((opt, oi) => {
                                const correct = opt === q.answer;
                                return (
                                  <div key={oi} style={{
                                    display: 'flex', alignItems: 'center', gap: 10,
                                    padding: '9px 14px', borderRadius: 8,
                                    border: correct ? '1.5px solid #4ade80' : '1.5px solid #e2e8f0',
                                    background: correct ? '#f0fdf4' : '#fafafa',
                                  }}>
                                    <span style={{
                                      width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
                                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                                      fontSize: 12, fontWeight: 700,
                                      background: correct ? '#22c55e' : '#e2e8f0',
                                      color: correct ? '#fff' : '#64748b',
                                    }}>{String.fromCharCode(65 + oi)}</span>
                                    <span style={{
                                      fontSize: 14, flex: 1,
                                      color: correct ? '#166534' : '#334155',
                                      fontWeight: correct ? 600 : 400,
                                    }}>{opt}</span>
                                    {correct && (
                                      <span style={{ fontSize: 11, fontWeight: 700, color: '#16a34a' }}>✓ CORRECT</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* FillUp */}
                          {q.type === 'FillUp' && (
                            <div style={{
                              background: '#f5f3ff', border: '1.5px solid #a78bfa',
                              borderRadius: 8, padding: '12px 16px',
                              display: 'flex', alignItems: 'center', gap: 10,
                            }}>
                              <span style={{ fontSize: 20 }}>✏️</span>
                              <div>
                                <div style={{ fontSize: 10, fontWeight: 700, color: '#7c3aed', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 2 }}>Answer</div>
                                <div style={{ fontSize: 15, fontWeight: 700, color: '#4c1d95' }}>{q.answer}</div>
                              </div>
                            </div>
                          )}

                          {/* TrueFalse */}
                          {q.type === 'TrueFalse' && (
                            <div style={{ display: 'flex', gap: 12 }}>
                              {['True', 'False'].map(v => {
                                const correct = q.answer === v;
                                return (
                                  <div key={v} style={{
                                    flex: 1, padding: '12px', borderRadius: 10, textAlign: 'center',
                                    border: correct ? '2px solid #22c55e' : '1.5px solid #e2e8f0',
                                    background: correct ? '#f0fdf4' : '#f8fafc',
                                    color: correct ? '#15803d' : '#94a3b8',
                                    fontWeight: correct ? 700 : 500, fontSize: 14,
                                  }}>
                                    <div style={{ fontSize: 26, marginBottom: 4 }}>{v === 'True' ? '✅' : '❌'}</div>
                                    {v}
                                    {correct && <div style={{ fontSize: 10, marginTop: 4, color: '#16a34a', fontWeight: 700 }}>← CORRECT</div>}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Match */}
                          {q.type === 'Match' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 30px 1fr', gap: '0 10px', marginBottom: 4 }}>
                                <div style={{ fontSize: 10, fontWeight: 700, color: '#92400e', letterSpacing: 1, textTransform: 'uppercase' }}>Column A</div>
                                <div />
                                <div style={{ fontSize: 10, fontWeight: 700, color: '#92400e', letterSpacing: 1, textTransform: 'uppercase' }}>Column B</div>
                              </div>
                              {(q.pairs || []).map((pair, pi) => (
                                <div key={pi} style={{ display: 'grid', gridTemplateColumns: '1fr 30px 1fr', alignItems: 'center', gap: '0 10px' }}>
                                  <div style={{ background: '#fff', border: '1.5px solid #fde68a', borderRadius: 8, padding: '8px 12px', fontSize: 13, fontWeight: 600, color: '#78350f' }}>{pair[0]}</div>
                                  <span style={{ color: '#f59e0b', fontWeight: 700, fontSize: 16, textAlign: 'center' }}>↔</span>
                                  <div style={{ background: '#fff', border: '1.5px solid #fde68a', borderRadius: 8, padding: '8px 12px', fontSize: 13, color: '#92400e' }}>{pair[1]}</div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Prev / Next navigation */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <button
                      disabled={previewCurrentQ === 0}
                      onClick={() => setPreviewCurrentQ(c => c - 1)}
                      style={{
                        padding: '9px 20px', borderRadius: 8,
                        border: '1.5px solid #e2e8f0', background: '#fff',
                        color: previewCurrentQ === 0 ? '#cbd5e1' : '#334155',
                        fontWeight: 600, fontSize: 14,
                        cursor: previewCurrentQ === 0 ? 'not-allowed' : 'pointer',
                      }}
                    >← Prev</button>

                    <span style={{ fontSize: 13, color: '#94a3b8' }}>
                      {previewCurrentQ + 1} / {previewQuestions.length}
                    </span>

                    <button
                      disabled={previewCurrentQ === previewQuestions.length - 1}
                      onClick={() => setPreviewCurrentQ(c => c + 1)}
                      style={{
                        padding: '9px 20px', borderRadius: 8, border: 'none',
                        background: previewCurrentQ === previewQuestions.length - 1 ? '#e2e8f0' : '#2563eb',
                        color: previewCurrentQ === previewQuestions.length - 1 ? '#94a3b8' : '#fff',
                        fontWeight: 600, fontSize: 14,
                        cursor: previewCurrentQ === previewQuestions.length - 1 ? 'not-allowed' : 'pointer',
                      }}
                    >Next →</button>
                  </div>
                </>
              )}

              {/* Footer buttons */}
              <div style={{ display: 'flex', gap: 12, marginTop: 20, justifyContent: 'flex-end' }}>
                <button className="btn-ghost" onClick={() => { setPreviewQuiz(null); setPreviewCurrentQ(0); }}>Close</button>
                {previewQuiz.status !== 'published' && (
                  <button className="btn-primary" onClick={() => publishQuiz(previewQuiz)}>
                    🚀 Publish to Students
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Tabs ─────────────────────────────────────────────── */}
      <div className="quiz-tabs">
        <button className={tab === 'list' ? 'active' : ''} onClick={() => setTab('list')}>📋 My Quizzes</button>
        <button className={tab === 'create' ? 'active' : ''} onClick={() => { setTab('create'); resetWizard(); }}>➕ Create Quiz</button>
        {tab === 'analytics' && <button className="active">📊 Analytics</button>}
      </div>

      {/* ── LIST TAB ─────────────────────────────────────────── */}
      {tab === 'list' && (
        <div className="quiz-list">
          <div className="quiz-list-header">
            <h2>My Quizzes</h2>
            {ollamaStatus && (
              <div className={`ollama-badge ${ollamaStatus.running ? 'on' : 'off'}`}>
                {ollamaStatus.running ? '🟢 Gemma AI Ready' : '🔴 Gemma Offline'}
              </div>
            )}
          </div>
          {quizzes.length === 0 ? (
            <div className="empty-state">
              <div style={{ fontSize: 48 }}>🧠</div>
              <h3>No quizzes yet</h3>
              <p>Create your first AI-powered quiz!</p>
              <button className="btn-primary" onClick={() => { setTab('create'); resetWizard(); }}>Create Quiz</button>
            </div>
          ) : (
            <div className="quiz-cards">
              {quizzes.map(q => (
                <div key={q.id} className="quiz-card">
                  <div className="quiz-card-header">
                    <div>
                      <h3>{q.title}</h3>
                      <div className="quiz-meta">
                        <span>📚 {q.subject}</span>
                        <span>🏫 Class {q.class}{q.section ? '-' + q.section : ''}</span>
                        <span>⏱ {q.timer} min</span>
                        <span>📊 {q.max_marks} marks</span>
                      </div>
                    </div>
                    <div className={`quiz-status ${q.status}`}>
                      {q.status === 'published' ? '🟢 Published' : '📝 Draft'}
                    </div>
                  </div>
                  <div className="quiz-stats">
                    <div className="stat"><span>{q.total_submissions || 0}</span><label>Submissions</label></div>
                    <div className="stat"><span>{q.total_views || 0}</span><label>Views</label></div>
                    <div className="stat"><span>{q.avg_score || 0}%</span><label>Avg Score</label></div>
                  </div>
                  <div className="quiz-card-actions">
                    <button className="btn-sm" onClick={() => openPreview(q)}>👁 Preview</button>
                    <button className="btn-sm" onClick={() => openAnalytics(q)}>📊 Analytics</button>
                    {q.status !== 'published' && (
                      <button className="btn-sm btn-success" onClick={() => publishQuiz(q)}>🚀 Publish</button>
                    )}
                    <button className="btn-sm btn-danger" onClick={() => deleteQuiz(q.id)}>🗑 Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── CREATE WIZARD ─────────────────────────────────────── */}
      {tab === 'create' && (
        <div className="quiz-wizard">
          <div className="wizard-steps">
            {STEPS.map((s, i) => (
              <div key={s} className={`wizard-step ${i === step ? 'active' : i < step ? 'done' : ''}`}>
                <div className="step-dot">{i < step ? '✓' : i + 1}</div>
                <span>{s}</span>
              </div>
            ))}
          </div>

          <div className="wizard-body">

            {/* Step 0: Setup */}
            {step === 0 && (
              <div className="wizard-panel fade-in">
                <h2>🎯 Quiz Setup</h2>
                <p>Configure basic quiz details</p>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Quiz Title (optional)</label>
                    <input value={setup.title} onChange={e => setSetup({ ...setup, title: e.target.value })} placeholder="e.g. Biology Chapter 1 Quiz" />
                  </div>
                  <div className="form-group">
                    <label>Subject *</label>
                    <input value={setup.subject} onChange={e => setSetup({ ...setup, subject: e.target.value })} placeholder="e.g. Biology" />
                  </div>
                  <div className="form-group">
                    <label>Class *</label>
                    <select value={setup.class} onChange={e => setSetup({ ...setup, class: e.target.value })}>
                      <option value="">Select class</option>
                      {CLASSES.map(c => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Section</label>
                    <select value={setup.section} onChange={e => setSetup({ ...setup, section: e.target.value })}>
                      <option value="">All Sections</option>
                      {SECTIONS.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
                <button className="btn-primary" onClick={() => {
                  if (!setup.subject || !setup.class) return alert('Fill subject and class');
                  setStep(1);
                }}>
                  Next: Upload Textbook →
                </button>
              </div>
            )}

            {/* Step 1: Upload */}
            {step === 1 && (
              <div className="wizard-panel fade-in">
                <h2>📖 Upload Textbook</h2>
                <p>Upload a textbook or notes file to extract topics automatically.</p>
                <div className="upload-zone" onClick={() => fileRef.current.click()}>
                  {loading
                    ? <div className="upload-loading"><div className="spinner" /><p>Parsing file...</p></div>
                    : <><div style={{ fontSize: 56 }}>📚</div><h3>{filename || 'Click to upload'}</h3><p>Supports PDF, DOCX, TXT</p></>
                  }
                </div>
                <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" onChange={handleFileUpload} style={{ display: 'none' }} />
                <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                  <button className="btn-ghost" onClick={() => setStep(0)}>← Back</button>
                </div>
              </div>
            )}

            {/* Step 2: Topics */}
            {step === 2 && (
              <div className="wizard-panel fade-in">
                <h2>📑 Select Topics</h2>
                <p>Expand chapters and select topics for the quiz</p>
                <div className="chapters-list">
                  {chapters.map(ch => (
                    <div key={ch.id} className="chapter-item">
                      <div className="chapter-header" onClick={() => setExpandedChapter(expandedChapter === ch.id ? null : ch.id)}>
                        <span className="ch-toggle">{expandedChapter === ch.id ? '−' : '+'}</span>
                        <span className="ch-title">{ch.title}</span>
                        <span className="ch-count">{ch.topics.filter(t => selectedTopics.includes(t)).length}/{ch.topics.length} selected</span>
                      </div>
                      {expandedChapter === ch.id && (
                        <div className="topics-list">
                          <button className="select-all-btn" onClick={() => {
                            const allSel = ch.topics.every(t => selectedTopics.includes(t));
                            if (allSel) setSelectedTopics(p => p.filter(t => !ch.topics.includes(t)));
                            else setSelectedTopics(p => [...new Set([...p, ...ch.topics])]);
                          }}>{ch.topics.every(t => selectedTopics.includes(t)) ? 'Deselect All' : 'Select All'}</button>
                          {ch.topics.map(topic => (
                            <label key={topic} className={`topic-item ${selectedTopics.includes(topic) ? 'selected' : ''}`}>
                              <input type="checkbox" checked={selectedTopics.includes(topic)} onChange={() => toggleTopic(topic)} />
                              <span>{topic}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="selected-topics-bar">
                  <strong>{selectedTopics.length} topics selected</strong>
                  <div className="selected-tags">
                    {selectedTopics.map(t => (
                      <span key={t} className="topic-tag">{t} <button onClick={() => toggleTopic(t)}>×</button></span>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button className="btn-ghost" onClick={() => setStep(1)}>← Back</button>
                  <button className="btn-primary" disabled={!selectedTopics.length} onClick={() => setStep(3)}>Next: Configure →</button>
                </div>
              </div>
            )}

            {/* Step 3: Config */}
            {step === 3 && (
              <div className="wizard-panel fade-in">
                <h2>⚙️ Quiz Configuration</h2>
                <div className="config-grid">
                  <div className="config-section">
                    <h4>Difficulty</h4>
                    <div className="diff-buttons">
                      {DIFFICULTIES.map(d => (
                        <button key={d} className={`diff-btn ${difficulty === d ? 'active' : ''}`} onClick={() => setDifficulty(d)}>
                          {d === 'easy' ? '🟢' : d === 'medium' ? '🟡' : '🔴'} {d.charAt(0).toUpperCase() + d.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="config-section">
                    <h4>Maximum Marks: <strong>{maxMarks}</strong></h4>
                    <input type="range" min="5" max="100" step="5" value={maxMarks} onChange={e => setMaxMarks(Number(e.target.value))} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}><span>5</span><span>100</span></div>
                  </div>
                  <div className="config-section">
                    <h4>Timer: <strong>{timerMin} minutes</strong></h4>
                    <input type="range" min="5" max="120" step="5" value={timerMin} onChange={e => setTimerMin(Number(e.target.value))} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}><span>5 min</span><span>120 min</span></div>
                  </div>
                  <div className="config-section">
                    <h4>Question Pattern</h4>
                    {QTYPES.map(type => (
                      <div key={type} className="pattern-row">
                        <label>{type}</label>
                        <div className="counter">
                          <button onClick={() => setPattern(p => ({ ...p, [type]: Math.max(0, (p[type] || 0) - 1) }))}>−</button>
                          <span>{pattern[type] || 0}</span>
                          <button onClick={() => setPattern(p => ({ ...p, [type]: (p[type] || 0) + 1 }))}>+</button>
                        </div>
                      </div>
                    ))}
                    <div className="pattern-summary">
                      <span>Total: {totalPatternQ()} questions</span>
                      <button className="auto-btn" onClick={() => {
                        const q = Math.max(3, Math.floor(maxMarks / 2));
                        setPattern({ MCQ: Math.ceil(q * 0.5), FillUp: Math.ceil(q * 0.3), Match: 1, TrueFalse: Math.ceil(q * 0.2) });
                      }}>🤖 Auto</button>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button className="btn-ghost" onClick={() => setStep(2)}>← Back</button>
                  <button className="btn-primary" disabled={totalPatternQ() === 0} onClick={handleGenerate}>
                    🚀 Generate with {ollamaStatus?.running ? 'Gemma AI' : 'Templates'}
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Generating */}
            {step === 4 && (
              <div className="wizard-panel fade-in generating-panel">
                <div className="generating-anim">
                  <div className="ai-brain">🧠</div>
                  <div className="pulse-rings" />
                </div>
                <h2>Generating Questions...</h2>
                <p>{ollamaStatus?.running ? '✨ Gemma AI is crafting your questions' : '📝 Building from templates'}</p>
                {generatingStatus && (
                  <p style={{ fontSize: 13, color: '#6366f1', fontWeight: 500, marginTop: 8 }}>⏳ {generatingStatus}</p>
                )}
                <p style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>Please keep this window open.</p>
              </div>
            )}

            {/* Step 5: Review */}
            {step === 5 && (
              <div className="wizard-panel fade-in">
                <div className="review-header">
                  <h2>✏️ Review & Edit Questions</h2>
                  <div className={`marks-meter ${totalQMarks() > maxMarks ? 'over' : ''}`}>
                    {totalQMarks() > maxMarks && <span>⚠️ Exceeds max marks!</span>}
                    <strong>{totalQMarks()} / {maxMarks} marks</strong>
                    <div className="marks-bar">
                      <div style={{ width: `${Math.min(100, (totalQMarks() / maxMarks) * 100)}%` }} />
                    </div>
                  </div>
                </div>

                <div className="add-question-bar">
                  <span>Add question:</span>
                  {QTYPES.map(t => (
                    <button key={t} className="btn-sm" onClick={() => addManualQuestion(t)}>+ {t}</button>
                  ))}
                </div>

                {questions.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                    <div style={{ fontSize: 40 }}>📭</div>
                    <p>No questions loaded. Add manually or go back and regenerate.</p>
                  </div>
                )}

                <div className="questions-review">
                  {questions.map((q, idx) => (
                    <div key={q.id || idx} className={`question-review-card ${editingQ === idx ? 'editing' : ''}`}>
                      <div className="qr-header">
                        <span className="qtype-badge">{q.type}</span>
                        <span className="qmarks">{q.marks} mark{q.marks !== 1 ? 's' : ''}</span>
                        <div className="qr-actions">
                          <button onClick={() => setEditingQ(editingQ === idx ? null : idx)}>✏️</button>
                          <button onClick={() => removeQuestion(idx)}>🗑</button>
                        </div>
                      </div>
                      {editingQ === idx ? (
                        <div className="question-editor">
                          <textarea value={q.text} onChange={e => updateQuestion(idx, 'text', e.target.value)} placeholder="Question text" rows={3} />
                          <div className="marks-edit">
                            <label>Marks:</label>
                            <input type="number" value={q.marks} min={1} onChange={e => {
                              const newM = Number(e.target.value);
                              if (totalQMarks() + (newM - q.marks) > maxMarks) alert(`⚠️ Exceeds max marks (${maxMarks})`);
                              updateQuestion(idx, 'marks', newM);
                            }} />
                          </div>
                          {q.type === 'MCQ' && (
                            <div className="options-editor">
                              {(q.options || []).map((opt, oi) => (
                                <div key={oi} className="option-row">
                                  <input value={opt} onChange={e => {
                                    const opts = [...(q.options || [])]; opts[oi] = e.target.value;
                                    updateQuestion(idx, 'options', opts);
                                  }} placeholder={`Option ${oi + 1}`} />
                                  <label>
                                    <input type="radio" checked={q.answer === opt} onChange={() => updateQuestion(idx, 'answer', opt)} /> Correct
                                  </label>
                                </div>
                              ))}
                            </div>
                          )}
                          {(q.type === 'FillUp' || q.type === 'MCQ') && (
                            <div>
                              <label>Answer:</label>
                              <input value={q.answer} onChange={e => updateQuestion(idx, 'answer', e.target.value)} />
                            </div>
                          )}
                          {q.type === 'TrueFalse' && (
                            <div className="tf-edit">
                              <label>Answer:</label>
                              {['True', 'False'].map(v => (
                                <label key={v}>
                                  <input type="radio" checked={q.answer === v} onChange={() => updateQuestion(idx, 'answer', v)} /> {v}
                                </label>
                              ))}
                            </div>
                          )}
                          {q.type === 'Match' && (
                            <div className="match-editor">
                              {(q.pairs || []).map((pair, pi) => (
                                <div key={pi} className="pair-row">
                                  <input value={pair[0]} onChange={e => { const p = [...q.pairs]; p[pi] = [e.target.value, p[pi][1]]; updateQuestion(idx, 'pairs', p); }} placeholder="Left" />
                                  <span>→</span>
                                  <input value={pair[1]} onChange={e => { const p = [...q.pairs]; p[pi] = [p[pi][0], e.target.value]; updateQuestion(idx, 'pairs', p); }} placeholder="Right" />
                                </div>
                              ))}
                            </div>
                          )}
                          <button className="btn-sm btn-success" onClick={() => setEditingQ(null)}>✓ Done</button>
                        </div>
                      ) : (
                        <div className="qr-preview">
                          <p><strong>Q{idx + 1}.</strong> {q.text || '(No question text)'}</p>
                          {q.type === 'MCQ' && <p style={{ color: '#64748b', fontSize: 13 }}>Options: {(q.options || []).join(' | ')} — Answer: <strong>{q.answer}</strong></p>}
                          {q.type === 'FillUp' && <p style={{ color: '#64748b', fontSize: 13 }}>Answer: <strong>{q.answer}</strong></p>}
                          {q.type === 'TrueFalse' && <p style={{ color: '#64748b', fontSize: 13 }}>Answer: <strong>{q.answer}</strong></p>}
                          {q.type === 'Match' && <p style={{ color: '#64748b', fontSize: 13 }}>{(q.pairs || []).length} pairs</p>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {totalQMarks() > maxMarks && (
                  <div className="alert-banner">⚠️ Total marks ({totalQMarks()}) exceeds max ({maxMarks}). Please remove or reduce some questions.</div>
                )}

                <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                  <button className="btn-ghost" onClick={() => setStep(3)}>← Reconfigure</button>
                  <button className="btn-ghost" onClick={saveDraft} disabled={loading}>💾 Save Draft</button>
                  <button className="btn-primary"
                    onClick={() => {
                      setTarget({ class: setup.class, section: setup.section, subject: setup.subject });
                      setStep(6);
                    }}
                    disabled={totalQMarks() > maxMarks || questions.length === 0}>
                    Preview & Publish →
                  </button>
                </div>
              </div>
            )}

            {/* Step 6: Publish with Targeting */}
            {step === 6 && (
              <div className="wizard-panel fade-in">
                <h2>🚀 Publish Quiz</h2>
                <p style={{ color: '#64748b', marginBottom: 20 }}>
                  Choose which students will see this quiz. Only students matching <strong>all selected criteria</strong> will be notified.
                </p>
                <div style={{ background: '#f0f9ff', border: '2px solid #bae6fd', borderRadius: 12, padding: 20, marginBottom: 24 }}>
                  <h4 style={{ margin: '0 0 14px', color: '#0369a1', fontSize: 16 }}>🎯 Target Students</h4>
                  <div className="form-grid">
                    <div className="form-group">
                      <label>Class *</label>
                      <select value={target.class} onChange={e => setTarget({ ...target, class: e.target.value })}>
                        <option value="">Select class</option>
                        {CLASSES.map(c => <option key={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Section <span style={{ color: '#94a3b8', fontSize: 12 }}>(optional)</span></label>
                      <select value={target.section} onChange={e => setTarget({ ...target, section: e.target.value })}>
                        <option value="">All Sections</option>
                        {SECTIONS.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Subject *</label>
                      <input value={target.subject} onChange={e => setTarget({ ...target, subject: e.target.value })} placeholder="e.g. Biology" />
                    </div>
                  </div>
                  <div style={{ marginTop: 12, padding: '10px 14px', background: '#e0f2fe', borderRadius: 8, fontSize: 13, color: '#0369a1' }}>
                    📢 Will be visible to: <strong>Class {target.class || '?'}{target.section ? '-' + target.section : ' (all sections)'}</strong> — Subject: <strong>{target.subject || '?'}</strong>
                  </div>
                </div>
                <div className="final-summary">
                  <div className="summary-grid">
                    <div><strong>Title:</strong> {setup.title || `${setup.subject} Quiz`}</div>
                    <div><strong>Difficulty:</strong> {difficulty}</div>
                    <div><strong>Questions:</strong> {questions.length}</div>
                    <div><strong>Total Marks:</strong> {totalQMarks()}/{maxMarks}</div>
                    <div><strong>Timer:</strong> {timerMin} minutes</div>
                    <div><strong>Topics:</strong> {selectedTopics.slice(0, 3).join(', ')}{selectedTopics.length > 3 ? ` +${selectedTopics.length - 3} more` : ''}</div>
                  </div>
                  <div className="questions-final-list">
                    {questions.map((q, i) => (
                      <div key={i} className="final-q-item">
                        <span className="qtype-badge sm">{q.type}</span>
                        <span>Q{i + 1}: {q.text}</span>
                        <span className="qmarks sm">{q.marks}m</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="publish-actions">
                  <button className="btn-ghost" onClick={() => setStep(5)}>← Back to Edit</button>
                  <button className="btn-ghost" onClick={saveDraft} disabled={loading}>💾 Save as Draft</button>
                  <button
                    className="btn-primary btn-publish"
                    onClick={publishWithTarget}
                    disabled={loading || !target.class || !target.subject || totalQMarks() > maxMarks}
                  >
                    {loading ? '⏳ Publishing...' : '🚀 Publish to Students'}
                  </button>
                </div>
                {(!target.class || !target.subject) && (
                  <p style={{ color: '#ef4444', fontSize: 13, marginTop: 8, textAlign: 'center' }}>
                    ⚠️ Please select a Class and Subject above before publishing.
                  </p>
                )}
              </div>
            )}

          </div>
        </div>
      )}

      {/* ── ANALYTICS TAB ─────────────────────────────────────── */}
      {tab === 'analytics' && analytics && (
        <div className="quiz-analytics fade-in">
          <div className="analytics-header">
            <button className="btn-ghost" onClick={() => setTab('list')}>← Back</button>
            <h2>📊 {analytics.quiz?.title} — Analytics</h2>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
              🎯 Class {analytics.quiz?.class}{analytics.quiz?.section ? '-' + analytics.quiz.section : ''} | {analytics.quiz?.subject}
            </div>
          </div>
          <div className="analytics-summary">
            <div className="a-stat"><div className="a-val">{analytics.submissions?.length || 0}</div><div className="a-label">Submitted</div></div>
            <div className="a-stat"><div className="a-val">{analytics.pendingStudents || 0}</div><div className="a-label">Pending</div></div>
            <div className="a-stat"><div className="a-val">{analytics.viewers?.length || 0}</div><div className="a-label">Viewed</div></div>
            <div className="a-stat"><div className="a-val">{analytics.avgScore || 0}%</div><div className="a-label">Avg Score</div></div>
          </div>
          <div className="analytics-sections">
            <div className="section-card">
              <h3>📋 Submissions</h3>
              {(analytics.submissions || []).length === 0
                ? <p style={{ color: '#64748b' }}>No submissions yet</p>
                : (
                  <table className="submissions-table">
                    <thead>
                      <tr><th>Student</th><th>Class</th><th>Roll No</th><th>Marks</th><th>Score</th><th>Time</th><th>Badge</th></tr>
                    </thead>
                    <tbody>
                      {analytics.submissions.map(s => (
                        <tr key={s.id}>
                          <td>{s.student_name}</td>
                          <td>{s.class}{s.section || ''}</td>
                          <td>{s.roll_number || '—'}</td>
                          <td>{s.obtained_marks}/{s.total_marks}</td>
                          <td>
                            <span className={`score-pill ${s.percentage >= 80 ? 'high' : s.percentage >= 50 ? 'mid' : 'low'}`}>
                              {Math.round(s.percentage)}%
                            </span>
                          </td>
                          <td>{Math.floor((s.time_taken || 0) / 60)}m {(s.time_taken || 0) % 60}s</td>
                          <td><button className="btn-sm" onClick={() => setBadgeModal(s)}>🏆 Award</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
            </div>
            <div className="section-card">
              <h3>👀 View Tracking</h3>
              <p style={{ fontSize: 13, color: '#64748b' }}>
                {analytics.viewers?.length || 0} of {analytics.totalStudents || 0} students viewed this quiz.
                {(analytics.totalStudents - (analytics.viewers?.length || 0)) > 0 &&
                  ` ${analytics.totalStudents - analytics.viewers.length} yet to view.`}
              </p>
              <div className="viewers-list">
                {(analytics.viewers || []).map(v => (
                  <div key={v.id} className="viewer-item">
                    <span>👤 {v.student_name}</span>
                    <span style={{ fontSize: 12, color: '#94a3b8' }}>
                      {new Date((v.viewed_at || 0) * 1000).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}