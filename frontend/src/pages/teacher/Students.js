import React, { useState, useEffect } from 'react';
import API from '../../utils/api';

const BADGES = [
  { name:'Star Performer', icon:'⭐', color:'#f59e0b' },
  { name:'Top Scorer', icon:'🏆', color:'#ec4899' },
  { name:'Most Improved', icon:'📈', color:'#14b8a6' },
  { name:'Hard Worker', icon:'💪', color:'#6366f1' },
  { name:'Creative', icon:'🎨', color:'#f97316' },
];

export default function TeacherStudents() {
  const [students, setStudents] = useState([]);
  const [filter, setFilter] = useState({ class:'', section:'' });
  const [badgeModal, setBadgeModal] = useState(null);
  const [badgeForm, setBadgeForm] = useState({ badge_name:'Star Performer', badge_icon:'⭐', badge_color:'#f59e0b', reason:'' });
  const [notif, setNotif] = useState('');

  useEffect(() => { fetchStudents(); }, [filter]);

  const fetchStudents = () => {
    const q = new URLSearchParams(filter).toString();
    API.get('/users/students?'+q).then(r => setStudents(r.data)).catch(()=>{});
  };

  const awardBadge = async () => {
    try {
      await API.post('/badges', { studentId: badgeModal.id, ...badgeForm });
      showNotif('🏆 Badge awarded to '+badgeModal.full_name+'!');
      setBadgeModal(null);
    } catch (err) { alert(err.response?.data?.message||'Failed'); }
  };

  const showNotif = (msg) => { setNotif(msg); setTimeout(()=>setNotif(''), 4000); };

  return (
    <div className='page-content'>
      {notif && <div className='notif-toast'>{notif}</div>}
      {badgeModal && (
        <div className='modal-overlay' onClick={()=>setBadgeModal(null)}>
          <div className='modal-box' onClick={e=>e.stopPropagation()}>
            <h3>Award Badge to {badgeModal.full_name}</h3>
            <p style={{color:'#64748b',marginBottom:16,fontSize:13}}>Class {badgeModal.class}{badgeModal.section?' - '+badgeModal.section:''}</p>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:16}}>
              {BADGES.map(b => (
                <button key={b.name} onClick={()=>setBadgeForm({...badgeForm,badge_name:b.name,badge_icon:b.icon,badge_color:b.color})}
                  style={{display:'flex',alignItems:'center',gap:8,padding:'10px 14px',border:'2px solid',borderColor:badgeForm.badge_name===b.name?b.color:'#e2e8f0',borderRadius:10,background:badgeForm.badge_name===b.name?b.color+'15':'white',cursor:'pointer',fontSize:13,fontWeight:600}}>
                  <span style={{fontSize:20}}>{b.icon}</span> {b.name}
                </button>
              ))}
            </div>
            <div className='form-group'>
              <label>Reason</label>
              <textarea rows={2} value={badgeForm.reason} onChange={e=>setBadgeForm({...badgeForm,reason:e.target.value})} placeholder='Why are you giving this badge?' />
            </div>
            <div style={{display:'flex',gap:10}}>
              <button className='btn btn-ghost' onClick={()=>setBadgeModal(null)}>Cancel</button>
              <button className='btn btn-primary' style={{flex:1}} onClick={awardBadge}>🏆 Award Badge</button>
            </div>
          </div>
        </div>
      )}

      <h1 className='page-title'>👨‍🎓 Students</h1>
      <div style={{display:'flex',gap:12,marginBottom:20,flexWrap:'wrap'}}>
        <select value={filter.class} onChange={e=>setFilter({...filter,class:e.target.value})}
          style={{padding:'9px 12px',border:'1.5px solid #e2e8f0',borderRadius:8,fontSize:13,outline:'none'}}>
          <option value=''>All Classes</option>
          {['6','7','8','9','10','11','12'].map(c=><option key={c}>{c}</option>)}
        </select>
        <input value={filter.section} onChange={e=>setFilter({...filter,section:e.target.value})} placeholder='Section (A/B/C)'
          style={{padding:'9px 12px',border:'1.5px solid #e2e8f0',borderRadius:8,fontSize:13,outline:'none',width:140}} />
        <span style={{padding:'9px 12px',background:'#f1f5f9',borderRadius:8,fontSize:13,color:'#64748b',fontWeight:600}}>{students.length} students</span>
      </div>

      <div style={{background:'white',border:'1px solid #e2e8f0',borderRadius:12,overflow:'hidden'}}>
        {students.length===0 ? (
          <div className='empty-state'><div className='emoji'>👨‍🎓</div><h3>No students found</h3></div>
        ) : (
          <table style={{width:'100%',borderCollapse:'collapse'}}>
            <thead><tr style={{background:'#f8fafc'}}>
              {['Name','Email','Class','Section','Roll No','Action'].map(h=>(
                <th key={h} style={{padding:'12px 16px',textAlign:'left',fontSize:12,fontWeight:700,color:'#64748b',textTransform:'uppercase'}}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {students.map(s => (
                <tr key={s.id} style={{borderTop:'1px solid #f1f5f9'}}>
                  <td style={{padding:'12px 16px',fontWeight:600}}>{s.full_name}</td>
                  <td style={{padding:'12px 16px',color:'#64748b',fontSize:13}}>{s.email}</td>
                  <td style={{padding:'12px 16px'}}><span className='badge badge-blue'>Class {s.class}</span></td>
                  <td style={{padding:'12px 16px'}}>{s.section||'-'}</td>
                  <td style={{padding:'12px 16px',color:'#64748b'}}>{s.roll_number||'-'}</td>
                  <td style={{padding:'12px 16px'}}>
                    <button className='btn btn-sm' style={{background:'#fef3c7',color:'#d97706',border:'1px solid #fbbf24'}} onClick={()=>setBadgeModal(s)}>🏆 Badge</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
