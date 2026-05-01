import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import API from '../utils/api';

export default function Profile() {
  const { user, login } = useAuth();
  const [form, setForm] = useState({ fullName: user?.full_name || '', phone: user?.phone || '', subject: user?.subject || '' });
  const [pw, setPw] = useState({ current: '', newPw: '', confirm: '' });
  const [saved, setSaved] = useState('');
  const [err, setErr] = useState('');

  const saveProfile = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const r = await API.put('/auth/profile', form);
      login(localStorage.getItem('token'), r.data.user);
      setSaved('Profile updated!'); setTimeout(() => setSaved(''), 3000);
    } catch (e) { setErr(e.response?.data?.message || 'Failed'); }
  };

  const changePassword = async (e) => {
    e.preventDefault(); setErr('');
    if (pw.newPw !== pw.confirm) return setErr('Passwords do not match');
    try {
      await API.put('/auth/password', { currentPassword: pw.current, newPassword: pw.newPw });
      setPw({ current: '', newPw: '', confirm: '' });
      setSaved('Password changed!'); setTimeout(() => setSaved(''), 3000);
    } catch (e) { setErr(e.response?.data?.message || 'Failed'); }
  };

  const inpStyle = { width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 14, fontFamily: 'inherit', outline: 'none' };

  return (
    <div className="page-content" style={{ maxWidth: 600 }}>
      <h1 className="page-title">👤 My Profile</h1>
      {saved && <div style={{ background: '#dcfce7', color: '#16a34a', padding: '10px 16px', borderRadius: 8, marginBottom: 16, fontWeight: 600 }}>{saved}</div>}
      {err && <div style={{ background: '#fee2e2', color: '#dc2626', padding: '10px 16px', borderRadius: 8, marginBottom: 16, fontWeight: 600 }}>{err}</div>}

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg,#4f46e5,#7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 800, fontSize: 28 }}>
            {(user?.full_name || '?')[0].toUpperCase()}
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>{user?.full_name}</div>
            <div style={{ fontSize: 13, color: '#64748b' }}>{user?.email} · {user?.role}</div>
            {user?.class && <div style={{ fontSize: 13, color: '#64748b' }}>Class {user.class}{user.section ? `-${user.section}` : ''}</div>}
          </div>
        </div>
        <h3 style={{ fontWeight: 700, marginBottom: 14 }}>Edit Profile</h3>
        <form onSubmit={saveProfile}>
          <div className="form-group"><label>Full Name</label><input style={inpStyle} value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} /></div>
          <div className="form-group"><label>Phone</label><input style={inpStyle} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
          {user?.role === 'teacher' && <div className="form-group"><label>Subject</label><input style={inpStyle} value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} /></div>}
          <button type="submit" className="btn btn-primary">Save Changes</button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ fontWeight: 700, marginBottom: 14 }}>Change Password</h3>
        <form onSubmit={changePassword}>
          <div className="form-group"><label>Current Password</label><input style={inpStyle} type="password" value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} required /></div>
          <div className="form-group"><label>New Password</label><input style={inpStyle} type="password" value={pw.newPw} onChange={e => setPw({ ...pw, newPw: e.target.value })} required /></div>
          <div className="form-group"><label>Confirm New Password</label><input style={inpStyle} type="password" value={pw.confirm} onChange={e => setPw({ ...pw, confirm: e.target.value })} required /></div>
          <button type="submit" className="btn btn-ghost">Change Password</button>
        </form>
      </div>
    </div>
  );
}
