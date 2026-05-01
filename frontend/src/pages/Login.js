import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../utils/api';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '', role: 'student' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const r = await API.post('/auth/login', form);
      login(r.data.token, r.data.user);
      navigate('/' + r.data.user.role + '/dashboard');
    } catch (err) { setError(err.response?.data?.message || 'Login failed'); }
    finally { setLoading(false); }
  };

  const s = { wrap: {minHeight:'100vh',background:'linear-gradient(135deg,#667eea,#764ba2)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}, box: {background:'white',borderRadius:20,padding:'40px 36px',width:'100%',maxWidth:420,boxShadow:'0 20px 60px rgba(0,0,0,0.2)'}, title: {fontSize:24,fontWeight:800,color:'#0f172a',textAlign:'center',margin:'8px 0 4px'}, sub: {color:'#64748b',textAlign:'center',marginBottom:28}, label: {fontSize:12,fontWeight:600,color:'#374151',display:'block',marginBottom:6}, inp: {width:'100%',padding:'11px 14px',border:'1.5px solid #e2e8f0',borderRadius:9,fontSize:14,outline:'none',fontFamily:'inherit',marginBottom:14,boxSizing:'border-box'}, btn: {width:'100%',padding:13,background:loading?'#94a3b8':'#4f46e5',color:'white',border:'none',borderRadius:9,fontWeight:700,fontSize:15,cursor:'pointer',fontFamily:'inherit'}, err: {background:'#fee2e2',color:'#dc2626',padding:'10px 14px',borderRadius:8,marginBottom:14,fontSize:13,fontWeight:500}, roleRow: {display:'flex',gap:10,marginBottom:20} };

  return (
    <div style={s.wrap}>
      <div style={s.box}>
        <div style={{textAlign:'center',fontSize:52}}>🏫</div>
        <h1 style={s.title}>School Management</h1>
        <p style={s.sub}>Sign in to your account</p>
        <div style={s.roleRow}>
          {['student','teacher','parent'].map(role => (
            <button key={role} onClick={() => setForm({...form,role})}
              style={{flex:1,padding:'8px 4px',border:'2px solid',borderColor:form.role===role?'#4f46e5':'#e2e8f0',borderRadius:8,background:form.role===role?'#eef0ff':'white',color:form.role===role?'#4f46e5':'#64748b',cursor:'pointer',fontWeight:600,fontSize:12,fontFamily:'inherit'}}>
              {role==='student'?'👨‍🎓':role==='teacher'?'👨‍🏫':'👨‍👩‍👦'} {role.charAt(0).toUpperCase()+role.slice(1)}
            </button>
          ))}
        </div>
        {error && <div style={s.err}>{error}</div>}
        <form onSubmit={submit}>
          <label style={s.label}>Email</label>
          <input style={s.inp} type='email' value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder='you@school.edu' required />
          <label style={s.label}>Password</label>
          <input style={s.inp} type='password' value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder='Your password' required />
          <button style={s.btn} type='submit' disabled={loading}>{loading?'Signing in...':'Sign In'}</button>
        </form>
        <p style={{textAlign:'center',marginTop:20,fontSize:13,color:'#64748b'}}>No account? <Link to='/register' style={{color:'#4f46e5',fontWeight:600}}>Register here</Link></p>
        <div style={{marginTop:16,padding:12,background:'#f8fafc',borderRadius:8,fontSize:12,color:'#64748b'}}>
          <strong>Demo:</strong> tomhanks@gmail.com / tom@123 (Teacher)
        </div>
      </div>
    </div>
  );
}
