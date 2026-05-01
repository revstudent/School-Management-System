import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import API from '../../utils/api';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({});
  const [notifs, setNotifs] = useState([]);

  useEffect(() => {
    API.get('/dashboard/teacher').then(r => setStats(r.data)).catch(()=>{});
    API.get('/notifications').then(r => setNotifs(r.data.slice(0,8))).catch(()=>{});
  }, []);

  const cards = [
    { label:'Students', val: stats.students||0, icon:'👨‍🎓', color:'#4f46e5' },
    { label:'Assignments', val: stats.assignments||0, icon:'📝', color:'#10b981' },
    { label:'Quizzes', val: stats.quizzes||0, icon:'🧠', color:'#f59e0b' },
    { label:'Pending Grades', val: stats.pendingGrades||0, icon:'⏳', color:'#ef4444' },
    { label:'Badges Given', val: stats.badgesGiven||0, icon:'🏆', color:'#8b5cf6' },
  ];

  return (
    <div className='page-content'>
      <h1 className='page-title'>Welcome back, {user?.full_name} 👋</h1>
      <p className='page-sub'>Here is what is happening in your classes today</p>
      <div className='stat-grid'>
        {cards.map(c => (
          <div key={c.label} className='stat-card'>
            <div style={{fontSize:28,marginBottom:6}}>{c.icon}</div>
            <div className='stat-val' style={{color:c.color}}>{c.val}</div>
            <div className='stat-label'>{c.label}</div>
          </div>
        ))}
      </div>
      <div className='card'>
        <h3 style={{marginBottom:14,fontWeight:700}}>🔔 Recent Notifications</h3>
        {notifs.length===0 ? <p style={{color:'#94a3b8'}}>No notifications</p> : (
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            {notifs.map(n => (
              <div key={n.id} style={{display:'flex',gap:12,padding:'10px 14px',background:n.is_read?'#f8fafc':'#eef0ff',borderRadius:8,borderLeft:'3px solid',borderLeftColor:n.is_read?'#e2e8f0':'#4f46e5'}}>
                <div style={{flex:1}}>
                  <div style={{fontWeight:600,fontSize:14}}>{n.title}</div>
                  <div style={{fontSize:12,color:'#64748b',marginTop:2}}>{n.message}</div>
                </div>
                <div style={{fontSize:11,color:'#94a3b8',whiteSpace:'nowrap'}}>{new Date(n.created_at*1000).toLocaleDateString()}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
