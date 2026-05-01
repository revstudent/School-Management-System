import React, { useState, useEffect, useRef } from 'react';
import API from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

export default function StudentAssignments() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [submitModal, setSubmitModal] = useState(null);
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notif, setNotif] = useState('');
  const [filterTab, setFilterTab] = useState('all'); // all | pending | submitted
  const fileRef = useRef();

  useEffect(() => { fetchAssignments(); }, []);

  const fetchAssignments = async () => {
    try { const r = await API.get('/assignments/student'); setAssignments(r.data); } catch {}
  };

  const submitAssignment = async () => {
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('content', content);
      if (fileRef.current?.files[0]) fd.append('file', fileRef.current.files[0]);
      await API.post(`/assignments/${submitModal.id}/submit`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      showNotif('✅ Assignment submitted successfully!');
      setSubmitModal(null);
      setContent('');
      fetchAssignments();
    } catch (err) { alert(err.response?.data?.message || 'Submission failed'); }
    finally { setSubmitting(false); }
  };

  const showNotif = (msg) => { setNotif(msg); setTimeout(() => setNotif(''), 4000); };

  const filtered = assignments.filter(a => {
    if (filterTab === 'pending') return !a.submitted;
    if (filterTab === 'submitted') return a.submitted;
    return true;
  });

  const isOverdue = (a) => a.due_date && a.due_date < Math.floor(Date.now() / 1000) && !a.submitted;

  return (
    <div style={{ padding: 24, maxWidth: 900 }}>
      {notif && <div style={{ position: 'fixed', top: 20, right: 20, background: '#1e293b', color: 'white', padding: '14px 20px', borderRadius: 10, fontWeight: 600, zIndex: 9999 }}>{notif}</div>}

      {submitModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: 'white', borderRadius: 16, padding: 32, width: '90%', maxWidth: 500 }}>
            <h3 style={{ marginBottom: 8 }}>Submit: {submitModal.title}</h3>
            <p style={{ color: '#64748b', marginBottom: 20, fontSize: 14 }}>
              {submitModal.description || 'Complete and submit your assignment'}
            </p>
            {submitModal.file_url && (
              <a href={`http://localhost:5000${submitModal.file_url}`} target="_blank" rel="noreferrer"
                style={{ display: 'block', marginBottom: 16, color: '#4f46e5', fontSize: 14, textDecoration: 'none' }}>
                📎 View Assignment File
              </a>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Your Answer / Notes</label>
                <textarea rows={4} value={content} onChange={e => setContent(e.target.value)} placeholder="Write your answer here (optional if uploading file)..."
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14, resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8 }}>Upload File / Scanned Document</label>
                <div style={{ border: '2px dashed #c7d2fe', borderRadius: 10, padding: 20, textAlign: 'center', cursor: 'pointer', background: '#f8f9ff' }}
                  onClick={() => fileRef.current.click()}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>📄</div>
                  <p style={{ margin: 0, fontSize: 14, color: '#64748b' }}>Click to upload file or scanned document</p>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: '#94a3b8' }}>PDF, JPG, PNG, DOCX supported</p>
                </div>
                <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.docx" style={{ display: 'none' }} onChange={e => {
                  if (e.target.files[0]) showNotif(`📎 File selected: ${e.target.files[0].name}`);
                }} />
              </div>
              <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>
                💡 Tip: Use your phone camera to scan your physical document, save as PDF/JPG, then upload here.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button onClick={() => setSubmitModal(null)} style={{ flex: 1, padding: '12px', border: '1px solid #e2e8f0', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Cancel</button>
              <button onClick={submitAssignment} disabled={submitting || (!content && !fileRef.current?.files?.length)}
                style={{ flex: 2, padding: '12px', background: submitting ? '#94a3b8' : '#10b981', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 15 }}>
                {submitting ? 'Submitting...' : '✓ Submit Assignment'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <h2>My Assignments</h2>
        <div style={{ display: 'flex', gap: 6 }}>
          {[['all', 'All'], ['pending', '⏳ Pending'], ['submitted', '✅ Submitted']].map(([v, label]) => (
            <button key={v} onClick={() => setFilterTab(v)}
              style={{ padding: '8px 16px', border: `2px solid ${filterTab === v ? '#4f46e5' : '#e2e8f0'}`, borderRadius: 20, background: filterTab === v ? '#eef0ff' : 'white', color: filterTab === v ? '#4f46e5' : '#64748b', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 24px', color: '#64748b' }}>
          <div style={{ fontSize: 48 }}>{filterTab === 'submitted' ? '✅' : '📝'}</div>
          <h3 style={{ color: '#1e293b', marginTop: 12 }}>{filterTab === 'submitted' ? 'No submissions yet' : 'No pending assignments'}</h3>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map(a => (
            <div key={a.id} style={{ background: 'white', border: `1px solid ${isOverdue(a) ? '#fca5a5' : '#e2e8f0'}`, borderRadius: 12, padding: 20, opacity: isOverdue(a) ? 0.85 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <h3 style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>{a.title}</h3>
                    {isOverdue(a) && <span style={{ background: '#fee2e2', color: '#dc2626', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10 }}>OVERDUE</span>}
                    {a.my_badge && <span style={{ background: '#fef3c7', fontSize: 14 }}>🏆 {a.my_badge}</span>}
                  </div>
                  {a.description && <p style={{ fontSize: 13, color: '#64748b', marginBottom: 10, lineHeight: 1.5 }}>{a.description}</p>}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 12 }}>
                    <span style={{ background: '#f1f5f9', padding: '3px 10px', borderRadius: 10, color: '#64748b' }}>👨‍🏫 {a.teacher_name}</span>
                    <span style={{ background: '#f1f5f9', padding: '3px 10px', borderRadius: 10, color: '#64748b' }}>📚 {a.subject}</span>
                    <span style={{ background: '#f1f5f9', padding: '3px 10px', borderRadius: 10, color: '#64748b' }}>📊 {a.max_marks} marks</span>
                    {a.due_date && <span style={{ background: isOverdue(a) ? '#fee2e2' : '#fef3c7', padding: '3px 10px', borderRadius: 10, color: isOverdue(a) ? '#dc2626' : '#d97706' }}>⏰ {new Date(a.due_date * 1000).toLocaleDateString()}</span>}
                    {a.file_url && <a href={`http://localhost:5000${a.file_url}`} target="_blank" rel="noreferrer" style={{ background: '#eef0ff', padding: '3px 10px', borderRadius: 10, color: '#4f46e5', textDecoration: 'none', fontWeight: 600 }}>📎 View</a>}
                  </div>
                  {a.submitted && a.my_marks && (
                    <div style={{ marginTop: 10, padding: '8px 14px', background: '#dcfce7', borderRadius: 8, fontSize: 14 }}>
                      ✅ Graded: <strong>{a.my_marks}/{a.max_marks}</strong>
                    </div>
                  )}
                </div>
                <div>
                  {a.submitted ? (
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ background: '#dcfce7', color: '#16a34a', padding: '8px 16px', borderRadius: 8, fontWeight: 700, fontSize: 14 }}>✅ Submitted</div>
                      {!isOverdue(a) && (
                        <button onClick={() => { setSubmitModal(a); setContent(''); }}
                          style={{ display: 'block', marginTop: 8, width: '100%', padding: '6px', border: '1px solid #e2e8f0', borderRadius: 6, cursor: 'pointer', fontSize: 12, color: '#64748b', background: 'white' }}>
                          ✏️ Re-submit
                        </button>
                      )}
                    </div>
                  ) : (
                    <button onClick={() => { setSubmitModal(a); setContent(''); }} disabled={isOverdue(a)}
                      style={{ padding: '10px 20px', background: isOverdue(a) ? '#94a3b8' : '#4f46e5', color: 'white', border: 'none', borderRadius: 8, cursor: isOverdue(a) ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: 14 }}>
                      {isOverdue(a) ? '⏰ Overdue' : '📤 Submit'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
