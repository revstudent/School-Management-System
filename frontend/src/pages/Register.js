import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../utils/api';

export default function Register() {
  const [form, setForm] = useState({fullName:'',email:'',password:'',role:'student',class:'',section:'',rollNumber:'',subject:'',phone:'',parentEmail:''});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const r = await API.post('/auth/register', form);
      login(r.data.token, r.data.user);
      navigate('/' + r.data.user.role + '/dashboard');
    } catch (err) { setError(err.response?.data?.message || 'Registration failed'); }
    finally { setLoading(false); }
  };

  const inp = {width:'100%',padding:'11px 14px',border:'1.5px solid #e2e8f0',borderRadius:9,fontSize:14,outline:'none',fontFamily:'inherit',boxSizing:'border-box'};
  const lbl = {fontSize:12,fontWeight:600,color:'#374151',display:'block',marginBottom:6};

  return (
    <div style={{minHeight:'100vh',background:'linear-gradient(135deg,#667eea,#764ba2)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <div style={{background:'white',borderRadius:20,padding:'36px',width:'100%',maxWidth:480,boxShadow:'0 20px 60px rgba(0,0,0,0.2)'}}>
        <div style={{textAlign:'center',marginBottom:24}}>
          <div style={{fontSize:44}}>🏫</div>
          <h1 style={{fontSize:22,fontWeight:800,color:'#0f172a',marginTop:8}}>Create Account</h1>
        </div>
        <div style={{display:'flex',gap:8,marginBottom:20}}>
          {['student','teacher','parent'].map(role=>(
            <button key={role} onClick={()=>setForm({...form,role})}
              style={{flex:1,padding:'8px 4px',border:'2px solid',borderColor:form.role===role?'#4f46e5':'#e2e8f0',borderRadius:8,background:form.role===role?'#eef0ff':'white',color:form.role===role?'#4f46e5':'#64748b',cursor:'pointer',fontWeight:600,fontSize:12,fontFamily:'inherit'}}>
              {role.charAt(0).toUpperCase()+role.slice(1)}
            </button>
          ))}
        </div>
        {error && <div style={{background:'#fee2e2',color:'#dc2626',padding:'10px 14px',borderRadius:8,marginBottom:14,fontSize:13}}>{error}</div>}
        <form onSubmit={submit} style={{display:'flex',flexDirection:'column',gap:12}}>
          <div><label style={lbl}>Full Name *</label><input style={inp} value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})} placeholder='Your full name' required /></div>
          <div><label style={lbl}>Email *</label><input style={inp} type='email' value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder='you@school.edu' required /></div>
          <div><label style={lbl}>Password *</label><input style={inp} type='password' value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder='Min 6 characters' required /></div>
          {form.role==='student' && <>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
              <div><label style={lbl}>Class *</label><select style={inp} value={form.class} onChange={e=>setForm({...form,class:e.target.value})}><option value=''>Select</option>{['6','7','8','9','10','11','12'].map(c=><option key={c}>{c}</option>)}</select></div>
              <div><label style={lbl}>Section</label><input style={inp} value={form.section} onChange={e=>setForm({...form,section:e.target.value})} placeholder='A/B/C' /></div>
            </div>
            <div><label style={lbl}>Roll Number</label><input style={inp} value={form.rollNumber} onChange={e=>setForm({...form,rollNumber:e.target.value})} placeholder='Your roll number' /></div>
          </>}
          {form.role==='teacher' && <div><label style={lbl}>Subject</label><input style={inp} value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})} placeholder='e.g. Mathematics' /></div>}
          {form.role==='parent' && <div><label style={lbl}>Child Email</label><input style={inp} type='email' value={form.parentEmail} onChange={e=>setForm({...form,parentEmail:e.target.value})} placeholder='childs-email@school.edu' /></div>}
          <div><label style={lbl}>Phone</label><input style={inp} value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder='Phone number' /></div>
          <button type='submit' disabled={loading} style={{padding:13,background:loading?'#94a3b8':'#4f46e5',color:'white',border:'none',borderRadius:9,fontWeight:700,fontSize:15,cursor:'pointer',fontFamily:'inherit',marginTop:4}}>{loading?'Creating...':'Create Account'}</button>
        </form>
        <p style={{textAlign:'center',marginTop:16,fontSize:13,color:'#64748b'}}>Already registered? <Link to='/login' style={{color:'#4f46e5',fontWeight:600}}>Sign in</Link></p>
      </div>
    </div>
  );
}
