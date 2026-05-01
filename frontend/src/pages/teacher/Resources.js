import React, { useState, useEffect, useRef } from 'react';
import API from '../../utils/api';

export default function TeacherResources() {
  const [resources, setResources] = useState([]);
  const [view, setView] = useState('list');
  const [selectedRes, setSelectedRes] = useState(null);
  const [viewData, setViewData] = useState(null);
  const [notif, setNotif] = useState('');
  const [loading, setLoading] = useState(false);
  const fileRef = useRef();
  const [form, setForm] = useState({ title: '', description: '', subject: '', class: '', section: '', chapter: '', type: 'pdf', url: '', deadline: '', is_result: false });

  useEffect(() => { fetchResources(); }, []);

  const fetchResources = async () => {
    try { const r = await API.get('/resources'); setResources(r.data); } catch {}
  };

  const createResource = async () => {
    if (!form.title || !form.subject || !form.class) return alert('Title, subject and class are required');
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (fileRef.current?.files[0]) fd.append('file', fileRef.current.files[0]);
      await API.post('/resources', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      showNotif(form.is_result ? '📊 Results published! Students notified.' : '📚 Resource shared with students!');
      setView('list');
      setForm({ title: '', description: '', subject: '', class: '', section: '', chapter: '', type: 'pdf', url: '', deadline: '', is_result: false });
      if (fileRef.current) fileRef.current.value = '';
      fetchResources();
    } catch (err) { alert(err.response?.data?.message || 'Failed to create'); }
    finally { setLoading(false); }
  };

  const fetchViews = async (res) => {
    setSelectedRes(res);
    setView('views');
    try { const r = await API.get(`/resources/${res.id}/views`); setViewData(r.data); } catch {}
  };

  const deleteResource = async (id) => {
    if (!window.confirm('Delete this resource?')) return;
    await API.delete(`/resources/${id}`);
    fetchResources();
    if (view === 'views') setView('list');
    showNotif('Deleted');
  };

  const showNotif = (msg) => { setNotif(msg); setTimeout(() => setNotif(''), 4000); };

  const S = { input: { width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit' } };

  return (
    <div style={{ padding: 24, maxWidth: 1000 }}>
      {notif && <div style={{ position: 'fixed', top: 20, right: 20, background: '#1e293b', color: '#fff', padding: '14px 20px', borderRadius: 10, fontWeight: 600, zIndex: 9999, boxShadow: '0 4px 20px rgba(0,0,0,0.3)' }}>{notif}</div>}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 0, marginBottom: 24, borderBottom: '2px solid #e2e8f0' }}>
        {[['list', '📚 Resources'], ['create', '➕ Share / Publish'], ...(view === 'views' ? [['views', '👀 View Stats']] : [])].map(([v, label]) => (
          <button key={v} onClick={() => setView(v)} style={{ padding: '10px 22px', background: 'none', border: 'none', borderBottom: `3px solid ${view === v ? '#4f46e5' : 'transparent'}`, fontWeight: 600, fontSize: 14, color: view === v ? '#4f46e5' : '#64748b', cursor: 'pointer', marginBottom: -2 }}>{label}</button>
        ))}
      </div>

      {/* LIST */}
      {view === 'list' && (
        <div>
          <h2 style={{ marginBottom: 20, fontSize: 20, fontWeight: 800 }}>Shared Resources & Results</h2>
          {resources.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#64748b' }}>
              <div style={{ fontSize: 52 }}>📚</div>
              <h3 style={{ color: '#1e293b', margin: '12px 0 8px' }}>No resources yet</h3>
              <p>Share study materials or publish exam results</p>
              <button onClick={() => setView('create')} style={{ marginTop: 16, padding: '10px 24px', background: '#4f46e5', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Share First Resource</button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {resources.map(r => (
                <div key={r.id} style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 12, padding: 18, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: 32 }}>{r.is_result ? '📊' : r.type === 'video' ? '🎥' : r.type === 'link' ? '🔗' : '📄'}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <strong style={{ fontSize: 15 }}>{r.title}</strong>
                      {r.is_result && <span style={{ background: '#dbeafe', color: '#1d4ed8', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10 }}>RESULT</span>}
                    </div>
                    {r.description && <p style={{ fontSize: 13, color: '#64748b', marginBottom: 6 }}>{r.description}</p>}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 12 }}>
                      {[r.subject, `Class ${r.class}`, r.type].map(t => <span key={t} style={{ background: '#f1f5f9', padding: '2px 8px', borderRadius: 10, color: '#64748b' }}>{t}</span>)}
                      {r.deadline && <span style={{ background: '#fef3c7', padding: '2px 8px', borderRadius: 10, color: '#d97706' }}>⏰ {new Date(r.deadline * 1000).toLocaleDateString()}</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                    <div style={{ background: '#f8fafc', padding: '8px 14px', borderRadius: 8, textAlign: 'center', minWidth: 56 }}>
                      <div style={{ fontWeight: 800, fontSize: 18, color: '#4f46e5' }}>{r.total_views || 0}</div>
                      <div style={{ fontSize: 10, color: '#94a3b8' }}>Views</div>
                    </div>
                    <button onClick={() => fetchViews(r)} style={{ padding: '8px 14px', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>👀 Stats</button>
                    {(r.file_url || r.url) && (
                      <a href={r.file_url ? `http://localhost:5000${r.file_url}` : r.url} target="_blank" rel="noreferrer"
                        style={{ padding: '8px 14px', background: '#eef0ff', borderRadius: 8, fontSize: 13, fontWeight: 600, color: '#4f46e5', textDecoration: 'none' }}>📎 Open</a>
                    )}
                    <button onClick={() => deleteResource(r.id)} style={{ padding: '8px 12px', background: '#fee2e2', border: 'none', borderRadius: 8, cursor: 'pointer', color: '#dc2626' }}>🗑</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CREATE */}
      {view === 'create' && (
        <div style={{ maxWidth: 600 }}>
          <h2 style={{ marginBottom: 24 }}>Share Resource / Publish Results</h2>
          <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Type toggle */}
            <div style={{ display: 'flex', gap: 12, padding: 16, background: '#f8fafc', borderRadius: 10 }}>
              {[[false, '📚', 'Study Resource', 'Notes, PDFs, videos, links'], [true, '📊', 'Publish Results', 'Quiz, exam or assignment results']].map(([val, icon, title, sub]) => (
                <label key={title} style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', flex: 1, padding: 12, border: `2px solid ${form.is_result === val ? '#4f46e5' : '#e2e8f0'}`, borderRadius: 10, background: form.is_result === val ? '#eef0ff' : 'white', transition: 'all 0.2s' }}>
                  <input type="radio" checked={form.is_result === val} onChange={() => setForm({ ...form, is_result: val, type: val ? 'result' : 'pdf' })} style={{ accentColor: '#4f46e5' }} />
                  <div>
                    <div style={{ fontWeight: 700 }}>{icon} {title}</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>{sub}</div>
                  </div>
                </label>
              ))}
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Title *</label>
              <input style={S.input} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder={form.is_result ? 'e.g. Mid-Term 2025 Results' : 'e.g. Chapter 3 Notes'} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Description</label>
              <textarea style={{ ...S.input, resize: 'vertical' }} rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Brief description..." />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Subject *</label>
                <input style={S.input} value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Mathematics" />
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Class *</label>
                <select style={S.input} value={form.class} onChange={e => setForm({ ...form, class: e.target.value })}>
                  <option value="">Select class</option>
                  {['6','7','8','9','10','11','12'].map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            {!form.is_result && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Resource Type</label>
                    <select style={S.input} value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                      {[['pdf','📄 PDF'],['document','📝 Document'],['notes','📓 Notes'],['video','🎥 Video'],['link','🔗 Link'],['image','🖼 Image']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Deadline (optional)</label>
                    <input type="datetime-local" style={S.input} value={form.deadline} onChange={e => setForm({ ...form, deadline: e.target.value })} />
                  </div>
                </div>
                {(form.type === 'link' || form.type === 'video') && (
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>URL</label>
                    <input style={S.input} value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://..." />
                  </div>
                )}
              </>
            )}
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                {form.is_result ? 'Attach Result File (PDF, image)' : 'Upload File'}
              </label>
              <div style={{ border: '2px dashed #c7d2fe', borderRadius: 10, padding: 20, textAlign: 'center', cursor: 'pointer', background: '#f8f9ff' }}
                onClick={() => fileRef.current.click()}>
                <div style={{ fontSize: 32 }}>📎</div>
                <p style={{ margin: '8px 0 0', fontSize: 13, color: '#64748b' }}>Click to browse file</p>
              </div>
              <input ref={fileRef} type="file" style={{ display: 'none' }} onChange={e => e.target.files[0] && showNotif(`File selected: ${e.target.files[0].name}`)} />
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <button onClick={() => setView('list')} style={{ flex: 1, padding: 12, border: '1px solid #e2e8f0', borderRadius: 8, cursor: 'pointer', fontWeight: 600, background: 'white' }}>Cancel</button>
              <button onClick={createResource} disabled={loading}
                style={{ flex: 2, padding: 12, background: form.is_result ? '#1d4ed8' : '#4f46e5', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 15, opacity: loading ? 0.7 : 1 }}>
                {loading ? 'Saving...' : form.is_result ? '📊 Publish Results' : '📚 Share with Students'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW STATS */}
      {view === 'views' && selectedRes && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: 18, fontWeight: 800 }}>👀 View Stats: {selectedRes.title}</h2>
            <button onClick={() => setView('list')} style={{ padding: '8px 16px', border: '1px solid #e2e8f0', borderRadius: 8, cursor: 'pointer', fontWeight: 600, background: 'white' }}>← Back</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 24 }}>
            {[['Total Students', viewData?.totalStudents || 0, '#4f46e5'], ['Viewed', viewData?.viewers?.length || 0, '#10b981'], ['Pending', viewData?.pendingCount || 0, '#f59e0b']].map(([label, val, color]) => (
              <div key={label} style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20, textAlign: 'center' }}>
                <div style={{ fontSize: 28, fontWeight: 800, color }}>{val}</div>
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>{label}</div>
              </div>
            ))}
          </div>
          <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
            <h3 style={{ marginBottom: 14, fontSize: 15 }}>Students who viewed</h3>
            {!viewData?.viewers?.length ? (
              <p style={{ color: '#94a3b8' }}>No views yet</p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {viewData.viewers.map(v => (
                  <div key={v.id} style={{ background: '#f1f5f9', padding: '8px 14px', borderRadius: 20, fontSize: 13, fontWeight: 500 }}>
                    👤 {v.student_name} <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 6 }}>{new Date(v.viewed_at * 1000).toLocaleDateString()}</span>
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
