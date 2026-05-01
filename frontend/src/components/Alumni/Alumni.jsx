// src/components/Alumni/Alumni.jsx
// ─────────────────────────────────────────────────────────────
//  Alumni feature — School Management System
//  Matches the exact coding style of TeacherQuiz.jsx:
//   • import API from '../../utils/api'
//   • Same useState/useEffect patterns
//   • Inline styles (no external CSS dependency)
//   • Notification toast reuses .quiz-notif class
// ─────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import API from '../../utils/api';

// Pass `currentUser` prop from your auth context / parent component.
// Shape: { id, full_name, role, class, section }
export default function Alumni({ currentUser }) {
  const user = currentUser;

  const [alumni,      setAlumni]      = useState([]);
  const [batchYears,  setBatchYears]  = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [view,        setView]        = useState('list');   // 'list' | 'register' | 'success'
  const [myProfile,   setMyProfile]   = useState(null);
  const [notif,       setNotif]       = useState('');
  const [search,      setSearch]      = useState('');
  const [filterYear,  setFilterYear]  = useState('all');
  const [newAlumniId, setNewAlumniId] = useState('');
  const [submitting,  setSubmitting]  = useState(false);
  const [stats,       setStats]       = useState(null);
  const [form,        setForm]        = useState({ college_name: '', email: '', phone: '' });
  const [errors,      setErrors]      = useState({});

  const isStudent  = user?.role === 'student';
  const isTeacher  = user?.role === 'teacher' || user?.role === 'admin';
  const userClass  = String(user?.class || '');
  const canRegister = isStudent && userClass === '12';
  const canView     = isStudent ? (userClass === '11' || userClass === '12') : true;

  // ── fetch on mount ────────────────────────────────────────
  useEffect(() => {
    if (!canView) return;
    fetchAlumni();
    if (canRegister) fetchMyProfile();
    if (isTeacher)   fetchStats();
  }, []);

  // ── re-fetch on search / filter change (debounced) ────────
  useEffect(() => {
    if (!canView) return;
    const t = setTimeout(fetchAlumni, 300);
    return () => clearTimeout(t);
  }, [search, filterYear]);

  const fetchAlumni = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterYear !== 'all') params.append('year', filterYear);
      if (search.trim())        params.append('search', search.trim());
      const r = await API.get(`/alumni?${params.toString()}`);
      setAlumni(r.data.alumni       || []);
      setBatchYears(r.data.batchYears || []);
    } catch {
      showNotif('Failed to load alumni list.');
    } finally {
      setLoading(false);
    }
  };

  const fetchMyProfile = async () => {
    try {
      const r = await API.get('/alumni/my-profile');
      setMyProfile(r.data.registered ? r.data.alumni : null);
    } catch { setMyProfile(null); }
  };

  const fetchStats = async () => {
    try {
      const r = await API.get('/alumni/stats');
      setStats(r.data);
    } catch {}
  };

  const showNotif = (msg) => { setNotif(msg); setTimeout(() => setNotif(''), 5000); };

  // ── form validation ───────────────────────────────────────
  function validate() {
    const e = {};
    if (!form.college_name.trim()) e.college_name = 'College / University name is required.';
    if (!form.email.trim())        e.email = 'Email address is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Enter a valid email.';
    return e;
  }

  // ── register submit ───────────────────────────────────────
  const handleRegister = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSubmitting(true);
    try {
      const r = await API.post('/alumni/register', form);
      setNewAlumniId(r.data.alumni_id);
      setView('success');
      fetchAlumni();
      fetchMyProfile();
    } catch (err) {
      showNotif('❌ ' + (err.response?.data?.message || 'Registration failed. Try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  // ── teacher: delete ───────────────────────────────────────
  const handleDelete = async (id, name) => {
    if (!window.confirm(`Remove ${name} from the alumni directory?`)) return;
    try {
      await API.delete(`/alumni/${id}`);
      showNotif(`🗑 ${name} removed.`);
      fetchAlumni();
      if (isTeacher) fetchStats();
    } catch (err) {
      showNotif('❌ ' + (err.response?.data?.message || 'Delete failed.'));
    }
  };

  // ── ACCESS DENIED ─────────────────────────────────────────
  if (!canView) return (
    <div style={s.page}>
      <div style={s.accessDenied}>
        <div style={{ fontSize: 52 }}>🔒</div>
        <h2 style={s.adTitle}>Access Restricted</h2>
        <p style={s.adText}>The Alumni directory is available for Class 11 & 12 students.</p>
      </div>
    </div>
  );

  // ── SUCCESS SCREEN ────────────────────────────────────────
  if (view === 'success') return (
    <div style={s.page}>
      {notif && <div className="quiz-notif">{notif}</div>}
      <div style={s.centerWrap}>
        <div style={s.successCard}>
          <div style={s.successGlow} />
          <div style={{ fontSize: 52, position: 'relative' }}>🎓</div>
          <h2 style={s.successTitle}>Welcome to the Alumni Network!</h2>
          <p style={s.successSub}>Your profile is now live and visible to current students.</p>
          <div style={s.idCard}>
            <div style={s.idLabel}>YOUR ALUMNI ID</div>
            <div style={s.idValue}>{newAlumniId}</div>
          </div>
          <p style={s.idNote}>Save this ID — you may need it for alumni resources and events.</p>
          <button style={s.btnPrimary} onClick={() => setView('list')}>View Alumni Directory →</button>
        </div>
      </div>
    </div>
  );

  // ── REGISTER FORM ─────────────────────────────────────────
  if (view === 'register') return (
    <div style={s.page}>
      {notif && <div className="quiz-notif">{notif}</div>}
      <div style={s.formPage}>
        <button style={s.backBtn} onClick={() => setView('list')}>← Back to Directory</button>
        <div style={s.formCard}>
          <div style={s.formHeader}>
            <div style={s.formBadge}>CLASS 12 ALUMNI REGISTRATION</div>
            <h2 style={s.formTitle}>Create Your Alumni Profile</h2>
            <p style={s.formSub}>
              Your profile will help Class-11 students connect with experienced seniors.
            </p>
          </div>
          <div style={s.formBody}>
            <FormField label="Full Name"  value={user?.full_name || ''} disabled />
            <div style={s.twoCol}>
              <FormField label="Class"    value="12"                    disabled />
              <FormField label="Section"  value={user?.section || ''}   disabled />
            </div>
            <FormField
              label="College / University *"
              placeholder="e.g. IIT Bombay, Delhi University"
              value={form.college_name}
              error={errors.college_name}
              onChange={v => { setForm(f => ({ ...f, college_name: v })); setErrors(e => ({ ...e, college_name: '' })); }}
            />
            <FormField
              label="Email Address *"
              placeholder="your@email.com"
              value={form.email}
              error={errors.email}
              onChange={v => { setForm(f => ({ ...f, email: v })); setErrors(e => ({ ...e, email: '' })); }}
            />
            <FormField
              label="Phone Number (Optional)"
              placeholder="+91 XXXXX XXXXX"
              value={form.phone}
              onChange={v => setForm(f => ({ ...f, phone: v }))}
            />
          </div>
          <div style={s.formFooter}>
            <button style={s.btnGhost} onClick={() => setView('list')}>Cancel</button>
            <button style={s.btnPrimary} onClick={handleRegister} disabled={submitting}>
              {submitting ? '⏳ Creating...' : '🎓 Create Alumni ID'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // ── MAIN LIST VIEW ────────────────────────────────────────
  return (
    <div style={s.page}>
      {notif && <div className="quiz-notif">{notif}</div>}

      {/* page header */}
      <div style={s.pageHeader}>
        <div>
          <h1 style={s.pageTitle}>🎓 Alumni Directory</h1>
          <p style={s.pageSub}>
            {isTeacher
              ? 'Manage and explore all alumni from your school.'
              : userClass === '11'
              ? 'Connect with Class-12 graduates from your school.'
              : 'You are part of the Class-12 alumni network.'}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {isTeacher && stats && (
            <div style={s.statsRow}>
              <StatPill icon="🎓" value={stats.total}    label="Total" />
              <StatPill icon="📅" value={stats.thisYear} label="This Year" />
            </div>
          )}
          {canRegister && (
            myProfile
              ? <div style={s.registeredBadge}>✅ Registered · {myProfile.alumni_id}</div>
              : <button style={s.btnPrimary} onClick={() => setView('register')}>
                  + Create Alumni Profile
                </button>
          )}
        </div>
      </div>

      {/* my profile strip */}
      {canRegister && myProfile && (
        <div style={s.myProfileCard}>
          <div style={s.mpLabel}>YOUR ALUMNI PROFILE</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={s.mpAvatar}>{initials(myProfile.name)}</div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#1e293b' }}>{myProfile.name}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                {myProfile.alumni_id} · {myProfile.college_name}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* search & filter */}
      <div style={s.toolbar}>
        <div style={s.searchWrap}>
          <span style={s.searchIcon}>🔍</span>
          <input
            style={s.searchInput}
            placeholder="Search by name or college…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select style={s.filterSelect} value={filterYear} onChange={e => setFilterYear(e.target.value)}>
          <option value="all">All Batches</option>
          {batchYears.map(y => <option key={y} value={y}>Batch {y}</option>)}
        </select>
      </div>

      {/* list */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <div style={s.spinner} /><p style={{ color: '#64748b', marginTop: 12 }}>Loading alumni…</p>
        </div>
      ) : alumni.length === 0 ? (
        <div style={s.emptyState}>
          <div style={{ fontSize: 52 }}>📭</div>
          <h3 style={{ margin: '12px 0 4px', color: '#334155' }}>No alumni found</h3>
          <p style={{ color: '#94a3b8', fontSize: 14 }}>
            {search ? 'Try a different search term.' : 'No alumni have registered yet.'}
          </p>
        </div>
      ) : (
        <div style={s.grid}>
          {alumni.map((a, i) => (
            <AlumniCard key={a.id} alumni={a} index={i} isTeacher={isTeacher}
              onDelete={() => handleDelete(a.id, a.name)} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ── sub-components ──────────────────────────────────────────── */

function AlumniCard({ alumni: a, index, isTeacher, onDelete }) {
  return (
    <div style={{ ...s.card, animationDelay: `${index * 0.05}s` }} className="alumni-anim">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <div style={s.avatar}>{initials(a.name)}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#1e293b' }}>{a.name}</div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
            Class 12-{a.section || '?'} · Batch {a.batch_year}
          </div>
        </div>
        {isTeacher && (
          <button style={s.deleteBtn} onClick={onDelete} title="Remove alumni">✕</button>
        )}
      </div>
      <div style={{ borderTop: '1px solid #f1f5f9', marginBottom: 12 }} />
      <InfoRow icon="🎓" text={a.college_name} />
      <InfoRow icon="✉️" text={a.email} />
      {a.phone && <InfoRow icon="📞" text={a.phone} />}
      <div style={s.idPill}>{a.alumni_id}</div>
    </div>
  );
}

function InfoRow({ icon, text }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
      <span style={{ fontSize: 14, flexShrink: 0, marginTop: 1 }}>{icon}</span>
      <span style={{ fontSize: 13, color: '#475569', wordBreak: 'break-all' }}>{text}</span>
    </div>
  );
}

function StatPill({ icon, value, label }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 10, padding: '10px 16px' }}>
      <span style={{ fontSize: 22 }}>{icon}</span>
      <div>
        <div style={{ fontSize: 20, fontWeight: 700, color: '#1e293b', lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>{label}</div>
      </div>
    </div>
  );
}

function FormField({ label, value, onChange, placeholder, disabled, error }) {
  return (
    <div style={{ marginBottom: 4 }}>
      <label style={s.fieldLabel}>{label}</label>
      <input
        style={{ ...s.fieldInput, ...(disabled ? s.fieldDisabled : {}), ...(error ? { borderColor: '#ef4444' } : {}) }}
        value={value} placeholder={placeholder || ''} disabled={disabled}
        onChange={e => onChange && onChange(e.target.value)}
      />
      {error && <div style={{ fontSize: 12, color: '#ef4444', marginTop: 4 }}>{error}</div>}
    </div>
  );
}

function initials(name = '') {
  return name.split(' ').map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || '?';
}

/* ── styles ──────────────────────────────────────────────────── */
const s = {
  page:     { padding: '24px', maxWidth: 1100, margin: '0 auto', fontFamily: "'Segoe UI', system-ui, sans-serif" },
  accessDenied: { textAlign: 'center', padding: '80px 20px', background: '#f8fafc', borderRadius: 16, border: '1px solid #e2e8f0' },
  adTitle:  { fontSize: 22, color: '#334155', margin: '14px 0 8px' },
  adText:   { color: '#94a3b8', fontSize: 15 },
  pageHeader: { display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 24 },
  pageTitle:  { fontSize: 26, fontWeight: 700, color: '#1e293b', margin: '0 0 4px' },
  pageSub:    { fontSize: 14, color: '#64748b', margin: 0 },
  statsRow:   { display: 'flex', gap: 12 },
  registeredBadge: { background: '#f0fdf4', border: '1px solid #86efac', color: '#15803d', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 600 },
  myProfileCard: { background: 'linear-gradient(135deg,#eff6ff,#f0fdf4)', border: '1.5px solid #bfdbfe', borderRadius: 12, padding: '14px 18px', marginBottom: 20 },
  mpLabel:  { fontSize: 10, fontWeight: 700, color: '#3b82f6', letterSpacing: '1.2px', textTransform: 'uppercase', marginBottom: 8 },
  mpAvatar: { width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg,#3b82f6,#6366f1)', color: '#fff', fontWeight: 700, fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  toolbar:     { display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' },
  searchWrap:  { position: 'relative', flex: 1, minWidth: 220 },
  searchIcon:  { position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 16 },
  searchInput: { width: '100%', padding: '9px 12px 9px 36px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box', background: '#fff', color: '#1e293b' },
  filterSelect: { padding: '9px 14px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 14, background: '#fff', color: '#475569', cursor: 'pointer', outline: 'none' },
  emptyState: { textAlign: 'center', padding: '60px 20px', background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0' },
  spinner:  { width: 36, height: 36, margin: '0 auto', border: '3px solid #e2e8f0', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' },
  grid:     { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 },
  card:     { background: '#fff', border: '1.5px solid #e2e8f0', borderRadius: 12, padding: '18px', animation: 'fadeUpCard 0.35s ease both' },
  avatar:   { width: 44, height: 44, borderRadius: '50%', flexShrink: 0, background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', color: '#fff', fontWeight: 700, fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  deleteBtn: { background: 'none', border: 'none', cursor: 'pointer', color: '#cbd5e1', fontSize: 16, padding: '2px 4px', borderRadius: 4 },
  idPill:   { marginTop: 12, display: 'inline-block', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '3px 10px', fontSize: 11, color: '#94a3b8', fontFamily: 'monospace', letterSpacing: '0.8px' },
  btnPrimary: { background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 22px', fontSize: 14, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  btnGhost:   { background: 'transparent', color: '#64748b', border: '1.5px solid #e2e8f0', borderRadius: 8, padding: '10px 22px', fontSize: 14, cursor: 'pointer' },
  backBtn:    { background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontSize: 14, marginBottom: 20, padding: 0 },
  formPage:   { maxWidth: 560, margin: '0 auto' },
  formCard:   { background: '#fff', border: '1.5px solid #e2e8f0', borderRadius: 14, overflow: 'hidden' },
  formHeader: { background: 'linear-gradient(135deg,#1e3a8a,#2563eb)', padding: '24px 28px' },
  formBadge:  { display: 'inline-block', background: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.3)', color: '#fff', borderRadius: 6, padding: '3px 10px', fontSize: 10, letterSpacing: '1.2px', marginBottom: 10 },
  formTitle:  { fontSize: 22, fontWeight: 700, color: '#fff', margin: '0 0 6px' },
  formSub:    { fontSize: 13, color: 'rgba(255,255,255,0.75)', margin: 0 },
  formBody:   { padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 14 },
  formFooter: { padding: '18px 28px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: 12 },
  twoCol:     { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 },
  fieldLabel: { display: 'block', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.9px', marginBottom: 6 },
  fieldInput: { width: '100%', padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box', color: '#1e293b' },
  fieldDisabled: { background: '#f8fafc', color: '#94a3b8', cursor: 'not-allowed' },
  centerWrap: { display: 'flex', justifyContent: 'center', padding: '40px 20px' },
  successCard: { maxWidth: 480, width: '100%', textAlign: 'center', background: '#fff', border: '1.5px solid #e2e8f0', borderRadius: 16, padding: '48px 36px', position: 'relative', overflow: 'hidden' },
  successGlow: { position: 'absolute', top: -60, left: '50%', transform: 'translateX(-50%)', width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle,#dbeafe 0%,transparent 70%)', pointerEvents: 'none' },
  successTitle: { fontSize: 24, fontWeight: 700, color: '#1e293b', margin: '12px 0 8px', position: 'relative' },
  successSub:   { fontSize: 14, color: '#64748b', margin: '0 0 28px', position: 'relative' },
  idCard:  { background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: 10, padding: '16px 24px', marginBottom: 14, position: 'relative' },
  idLabel: { fontSize: 10, fontWeight: 700, color: '#94a3b8', letterSpacing: '1.5px', textTransform: 'uppercase', marginBottom: 6 },
  idValue: { fontSize: 26, fontFamily: 'monospace', fontWeight: 700, color: '#3b82f6', letterSpacing: '1px' },
  idNote:  { fontSize: 12, color: '#94a3b8', marginBottom: 24, position: 'relative' },
};

if (typeof document !== 'undefined' && !document.getElementById('alumni-styles')) {
  const st = document.createElement('style');
  st.id = 'alumni-styles';
  st.textContent = `
    @keyframes fadeUpCard { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
    @keyframes spin        { to{transform:rotate(360deg)} }
    .alumni-anim:hover { box-shadow:0 4px 20px rgba(59,130,246,.12); border-color:#bfdbfe !important; }
  `;
  document.head.appendChild(st);
}