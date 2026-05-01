import React, { useState, useEffect, useRef } from 'react';
import API from '../../utils/api';

const BADGES = [
  { name: 'Star Performer', icon: '⭐', color: '#f59e0b' },
  { name: 'Perfect Work', icon: '💯', color: '#10b981' },
  { name: 'Creative Thinker', icon: '🎨', color: '#6366f1' },
  { name: 'Hard Worker', icon: '💪', color: '#ec4899' },
  { name: 'Most Improved', icon: '📈', color: '#14b8a6' },
  { name: 'Outstanding', icon: '🌟', color: '#f97316' },
];

export default function TeacherAssignments() {
  const [assignments, setAssignments] = useState([]);
  const [view, setView] = useState('list'); // list | create | submissions
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [viewers, setViewers] = useState([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [gradeModal, setGradeModal] = useState(null);
  const [gradeData, setGradeData] = useState({ marks: '', feedback: '', badge: '' });
  const [notif, setNotif] = useState('');
  const [loading, setLoading] = useState(false);
  const fileRef = useRef();

  const [form, setForm] = useState({ title: '', description: '', subject: '', class: '', section: '', dueDate: '', maxMarks: '100' });

  useEffect(() => { fetchAssignments(); }, []);

  const fetchAssignments = async () => {
    try { const r = await API.get('/assignments/teacher'); setAssignments(r.data); } catch {}
  };

  const fetchSubmissions = async (assignment) => {
    setSelectedAssignment(assignment);
    setView('submissions');
    try {
      const r = await API.get(`/assignments/${assignment.id}/submissions`);
      setSubmissions(r.data.submissions || []);
      setViewers(r.data.viewers || []);
      setTotalStudents(r.data.totalStudents || 0);
    } catch {}
  };

  const createAssignment = async () => {
    if (!form.title || !form.subject || !form.class) return alert('Fill all required fields');
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k === 'dueDate' ? 'dueDate' : k, v));
      if (fileRef.current?.files[0]) fd.append('file', fileRef.current.files[0]);
      await API.post('/assignments', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      showNotif('✅ Assignment created and students notified!');
      setView('list');
      setForm({ title: '', description: '', subject: '', class: '', section: '', dueDate: '', maxMarks: '100' });
      fetchAssignments();
    } catch (err) { alert(err.response?.data?.message || 'Failed'); }
    finally { setLoading(false); }
  };

  const gradeSubmission = async () => {
    if (!gradeData.marks) return alert('Enter marks');
    try {
      await API.put(`/assignments/submissions/${gradeModal.id}/grade`, gradeData);
      showNotif('✅ Graded!' + (gradeData.badge ? ` Badge "${gradeData.badge}" awarded!` : ''));
      setGradeModal(null);
      setGradeData({ marks: '', feedback: '', badge: '' });
      fetchSubmissions(selectedAssignment);
    } catch (err) { alert(err.response?.data?.message || 'Failed'); }
  };

  const deleteAssignment = async (id) => {
    if (!window.confirm('Delete this assignment?')) return;
    await API.delete(`/assignments/${id}`);
    fetchAssignments();
  };

  const showNotif = (msg) => { setNotif(msg); setTimeout(() => setNotif(''), 4000); };

  return (
    <div style={{ padding: 24, maxWidth: 1100 }}>
      {notif && <div style={{ position: 'fixed', top: 20, right: 20, background: '#1e293b', color: 'white', padding: '14px 20px', borderRadius: 10, fontWeight: 600, zIndex: 9999, boxShadow: '0 4px 20px rgba(0,0,0,0.3)' }}>{notif}</div>}

      {gradeModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'white', borderRadius: 16, padding: 32, width: '90%', maxWidth: 480 }}>
            <h3 style={{ marginBottom: 8 }}>Grade: {gradeModal.student_name}</h3>
            <p style={{ color: '#64748b', marginBottom: 20 }}>Assignment: {selectedAssignment?.title}</p>
            {gradeModal.file_url && (
              <a href={`http://localhost:5000${gradeModal.file_url}`} target="_blank" rel="noreferrer"
                style={{ display: 'block', marginBottom: 16, color: '#4f46e5', textDecoration: 'none', fontSize: 14 }}>
                📎 View Submitted File
              </a>
            )}
            {gradeModal.content && <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, marginBottom: 16, fontSize: 13 }}>{gradeModal.content}</div>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Marks (out of {selectedAssignment?.max_marks})</label>
                <input type="number" max={selectedAssignment?.max_marks} value={gradeData.marks}
                  onChange={e => setGradeData({ ...gradeData, marks: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8 }} />
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Feedback (optional)</label>
                <textarea rows={3} value={gradeData.feedback}
                  onChange={e => setGradeData({ ...gradeData, feedback: e.target.value })}
                  placeholder="Write feedback..."
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, resize: 'vertical', fontFamily: 'inherit' }} />
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8 }}>Award Badge (optional)</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {BADGES.map(b => (
                    <button key={b.name}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', border: `2px solid ${gradeData.badge === b.name ? b.color : '#e2e8f0'}`, borderRadius: 10, background: gradeData.badge === b.name ? b.color + '20' : 'white', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}
                      onClick={() => setGradeData({ ...gradeData, badge: gradeData.badge === b.name ? '' : b.name })}>
                      {b.icon} {b.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button onClick={() => { setGradeModal(null); setGradeData({ marks: '', feedback: '', badge: '' }); }}
                style={{ flex: 1, padding: '10px', border: '1px solid #e2e8f0', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Cancel</button>
              <button onClick={gradeSubmission}
                style={{ flex: 2, padding: '10px', background: '#10b981', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700 }}>
                ✓ Submit Grade
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '2px solid #e2e8f0', paddingBottom: 0 }}>
        {[['list', '📝 Assignments'], ['create', '➕ Create New'], ...(view === 'submissions' ? [['submissions', '📋 Submissions']] : [])].map(([v, label]) => (
          <button key={v} onClick={() => setView(v)}
            style={{ padding: '10px 20px', background: 'none', border: 'none', borderBottom: `2px solid ${view === v ? '#4f46e5' : 'transparent'}`, fontWeight: 600, fontSize: 14, color: view === v ? '#4f46e5' : '#64748b', cursor: 'pointer', marginBottom: -2 }}>
            {label}
          </button>
        ))}
      </div>

      {/* List */}
      {view === 'list' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h2>My Assignments</h2>
          </div>
          {assignments.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 24px', color: '#64748b' }}>
              <div style={{ fontSize: 48 }}>📝</div>
              <h3 style={{ color: '#1e293b' }}>No assignments yet</h3>
              <button onClick={() => setView('create')} style={{ marginTop: 12, padding: '10px 24px', background: '#4f46e5', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Create First Assignment</button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {assignments.map(a => (
                <div key={a.id} style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <h3 style={{ marginBottom: 6, color: '#1e293b' }}>{a.title}</h3>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 12, color: '#64748b' }}>
                        <span style={{ background: '#f1f5f9', padding: '2px 8px', borderRadius: 10 }}>📚 {a.subject}</span>
                        <span style={{ background: '#f1f5f9', padding: '2px 8px', borderRadius: 10 }}>🏫 Class {a.class}{a.section ? '-' + a.section : ''}</span>
                        <span style={{ background: '#f1f5f9', padding: '2px 8px', borderRadius: 10 }}>📊 {a.max_marks} marks</span>
                        {a.due_date && <span style={{ background: '#fef3c7', padding: '2px 8px', borderRadius: 10, color: '#d97706' }}>⏰ Due: {new Date(a.due_date * 1000).toLocaleDateString()}</span>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <div style={{ textAlign: 'center', background: '#f8fafc', padding: '8px 16px', borderRadius: 8 }}>
                        <div style={{ fontSize: 20, fontWeight: 800, color: '#4f46e5' }}>{a.total_submissions || 0}</div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>Submitted</div>
                      </div>
                      <div style={{ textAlign: 'center', background: '#f8fafc', padding: '8px 16px', borderRadius: 8 }}>
                        <div style={{ fontSize: 20, fontWeight: 800, color: '#10b981' }}>{a.total_views || 0}</div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>Viewed</div>
                      </div>
                      <div style={{ textAlign: 'center', background: '#f8fafc', padding: '8px 16px', borderRadius: 8 }}>
                        <div style={{ fontSize: 20, fontWeight: 800, color: '#94a3b8' }}>{(a.total_students || 0) - (a.total_submissions || 0)}</div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>Pending</div>
                      </div>
                      <button onClick={() => fetchSubmissions(a)} style={{ padding: '8px 16px', background: '#4f46e5', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>📋 Submissions</button>
                      <button onClick={() => deleteAssignment(a.id)} style={{ padding: '8px 12px', background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>🗑</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create */}
      {view === 'create' && (
        <div style={{ maxWidth: 600 }}>
          <h2 style={{ marginBottom: 24 }}>Create Assignment</h2>
          <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {[['title', 'Assignment Title *', 'text', 'e.g. Chapter 1 Problems'], ['subject', 'Subject *', 'text', 'e.g. Mathematics'], ['maxMarks', 'Maximum Marks', 'number', '100']].map(([key, label, type, ph]) => (
              <div key={key}>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>{label}</label>
                <input type={type} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} placeholder={ph}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }} />
              </div>
            ))}
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Description</label>
              <textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Assignment instructions..."
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Class *</label>
                <select value={form.class} onChange={e => setForm({ ...form, class: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14 }}>
                  <option value="">Select</option>
                  {['6','7','8','9','10','11','12'].map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Section</label>
                <input value={form.section} onChange={e => setForm({ ...form, section: e.target.value })} placeholder="A / B / All"
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14 }} />
              </div>
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Deadline</label>
              <input type="datetime-local" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14 }} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Attach File (optional)</label>
              <input ref={fileRef} type="file" style={{ fontSize: 13 }} />
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <button onClick={() => setView('list')} style={{ flex: 1, padding: '12px', border: '1px solid #e2e8f0', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Cancel</button>
              <button onClick={createAssignment} disabled={loading}
                style={{ flex: 2, padding: '12px', background: '#4f46e5', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 15 }}>
                {loading ? 'Creating...' : '✓ Create & Notify Students'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submissions */}
      {view === 'submissions' && selectedAssignment && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
            <h2>{selectedAssignment.title} — Submissions</h2>
            <div style={{ display: 'flex', gap: 12 }}>
              {[['Submitted', submissions.length, '#4f46e5'], ['Pending', totalStudents - submissions.length, '#f59e0b'], ['Viewed', viewers.length, '#10b981']].map(([label, val, color]) => (
                <div key={label} style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 16px', textAlign: 'center' }}>
                  <div style={{ fontSize: 22, fontWeight: 800, color }}>{val}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{label}</div>
                </div>
              ))}
            </div>
          </div>

          {submissions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 48, color: '#64748b' }}>
              <div style={{ fontSize: 40 }}>📭</div>
              <p>No submissions yet</p>
              <p style={{ fontSize: 13 }}>
                {viewers.length > 0 ? `${viewers.length} student(s) have viewed this assignment.` : 'No students have viewed this yet.'}
              </p>
            </div>
          ) : (
            <table style={{ width: '100%', background: 'white', borderRadius: 12, overflow: 'hidden', border: '1px solid #e2e8f0', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: '#f8fafc' }}>
                  {['Student', 'Class', 'Roll No', 'Submitted', 'File', 'Marks', 'Badge', 'Status', 'Action'].map(h => (
                    <th key={h} style={{ padding: '12px 14px', textAlign: 'left', color: '#64748b', fontWeight: 600, fontSize: 12 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {submissions.map(s => (
                  <tr key={s.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 14px', fontWeight: 600 }}>{s.student_name}</td>
                    <td style={{ padding: '12px 14px' }}>{s.class}{s.section || ''}</td>
                    <td style={{ padding: '12px 14px' }}>{s.roll_number || '—'}</td>
                    <td style={{ padding: '12px 14px', fontSize: 12, color: '#64748b' }}>{new Date(s.submitted_at * 1000).toLocaleString()}</td>
                    <td style={{ padding: '12px 14px' }}>
                      {s.file_url ? <a href={`http://localhost:5000${s.file_url}`} target="_blank" rel="noreferrer" style={{ color: '#4f46e5', fontSize: 12 }}>📎 View</a> : '—'}
                    </td>
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: s.marks ? '#16a34a' : '#94a3b8' }}>{s.marks ? `${s.marks}/${selectedAssignment.max_marks}` : '—'}</td>
                    <td style={{ padding: '12px 14px' }}>{s.badge || '—'}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: s.status === 'graded' ? '#dcfce7' : '#fef3c7', color: s.status === 'graded' ? '#16a34a' : '#d97706' }}>
                        {s.status}
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <button onClick={() => { setGradeModal(s); setGradeData({ marks: s.marks || '', feedback: s.feedback || '', badge: s.badge || '' }); }}
                        style={{ padding: '6px 14px', background: '#4f46e5', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600, fontSize: 12 }}>
                        {s.status === 'graded' ? '✏️ Edit' : '✓ Grade'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* View tracking */}
          <div style={{ marginTop: 24, background: 'white', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
            <h3 style={{ marginBottom: 12, fontSize: 15 }}>👀 Who Viewed ({viewers.length}/{totalStudents})</h3>
            {viewers.length === 0 ? <p style={{ color: '#94a3b8', fontSize: 14 }}>No views yet</p> : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {viewers.map(v => (
                  <div key={v.id} style={{ background: '#f1f5f9', padding: '6px 12px', borderRadius: 20, fontSize: 13, fontWeight: 500 }}>
                    👤 {v.student_name}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
