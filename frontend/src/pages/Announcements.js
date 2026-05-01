import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import API from '../utils/api';

export default function Announcements() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: '', content: '', targetClass: 'all', targetRole: 'all' });
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { API.get('/announcements').then(r => setItems(r.data)).catch(()=>{}); }, []);

  const post = async (e) => {
    e.preventDefault();
    try {
      await API.post('/announcements', form);
      setShowForm(false);
      setForm({ title:'', content:'', targetClass:'all', targetRole:'all' });
      const r = await API.get('/announcements');
      setItems(r.data);
    } catch (err) { alert(err.response?.data?.message||'Failed'); }
  };

  return (
    <div className='page-content'>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:24}}>
        <div>
          <h1 className='page-title'>📢 Announcements</h1>
          <p className='page-sub'>School-wide notices and updates</p>
        </div>
        {user?.role==='teacher' && (
          <button className='btn btn-primary' onClick={()=>setShowForm(s=>!s)}>{showForm?'Cancel':'+ Post Announcement'}</button>
        )}
      </div>

      {showForm && (
        <div className='card' style={{marginBottom:20}}>
          <h3 style={{marginBottom:16}}>Post New Announcement</h3>
          <form onSubmit={post} style={{display:'flex',flexDirection:'column',gap:12}}>
            <div className='form-group'><label>Title</label><input className='' value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder='Announcement title' required /></div>
            <div className='form-group'><label>Content</label><textarea rows={4} value={form.content} onChange={e=>setForm({...form,content:e.target.value})} placeholder='Write your announcement...' required /></div>
            <div className='form-row'>
              <div className='form-group'><label>Target Role</label><select value={form.targetRole} onChange={e=>setForm({...form,targetRole:e.target.value})}><option value='all'>All</option><option value='student'>Students</option><option value='teacher'>Teachers</option><option value='parent'>Parents</option></select></div>
              <div className='form-group'><label>Target Class</label><input value={form.targetClass} onChange={e=>setForm({...form,targetClass:e.target.value})} placeholder='all or class number' /></div>
            </div>
            <button type='submit' className='btn btn-primary'>📢 Post Announcement</button>
          </form>
        </div>
      )}

      <div style={{display:'flex',flexDirection:'column',gap:12}}>
        {items.length===0 && <div className='empty-state'><div className='emoji'>📢</div><h3>No announcements yet</h3></div>}
        {items.map(a => (
          <div key={a.id} className='card'>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:8}}>
              <h3 style={{fontWeight:700,fontSize:16}}>{a.title}</h3>
              <div style={{fontSize:12,color:'#94a3b8',whiteSpace:'nowrap',marginLeft:12}}>{new Date(a.created_at*1000).toLocaleDateString()}</div>
            </div>
            <p style={{color:'#374151',lineHeight:1.6,marginBottom:10}}>{a.content}</p>
            <div style={{fontSize:12,color:'#64748b'}}>Posted by <strong>{a.teacher_name}</strong></div>
          </div>
        ))}
      </div>
    </div>
  );
}
