import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import API from '../../utils/api';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({});
  const [notifs, setNotifs] = useState([]);
  const [badges, setBadges] = useState([]);

  useEffect(() => {
    API.get('/dashboard/student').then(r => setStats(r.data)).catch(()=>{});
    API.get('/notifications').then(r => setNotifs(r.data.slice(0,8))).catch(()=>{});
    API.get('/badges/me').then(r => setBadges(r.data.slice(0,6))).catch(()=>{});
  }, []);

  const cards = [
    { label:'Pending Assignments', val: stats.pendingAssignments||0, icon:'📝', color:'#ef4444' },
    { label:'Available Quizzes', val: stats.availableQuizzes||0, icon:'🧠', color:'#4f46e5' },
    { label:'Avg Score', val: (stats.avgScore||0)+'%', icon:'📊', color:'#10b981' },
    { label:'Active Goals', val: stats.activeGoals||0, icon:'🎯', color:'#f59e0b' },
    { label:'Badges Earned', val: stats.totalBadges||0, icon:'🏆', color:'#8b5cf6' },
  ];

  return (
    <div className='page-content'>
      <h1 className='page-title'>Hello, {user?.full_name} 👋</h1>
      <p className='page-sub'>Class {user?.class}{user?.section?' - '+user.section:''} {user?.roll_number?'| Roll #'+user.roll_number:''}</p>
      <div className='stat-grid'>
        {cards.map(c => (
          <div key={c.label} className='stat-card'>
            <div style={{fontSize:28,marginBottom:6}}>{c.icon}</div>
            <div className='stat-val' style={{color:c.color}}>{c.val}</div>
            <div className='stat-label'>{c.label}</div>
          </div>
        ))}
      </div>
      {badges.length>0 && (
        <div className='card' style={{marginBottom:16}}>
          <h3 style={{marginBottom:14,fontWeight:700}}>🏆 My Recent Badges</h3>
          <div style={{display:'flex',flexWrap:'wrap',gap:10}}>
            {badges.map(b => (
              <div key={b.id} style={{display:'flex',alignItems:'center',gap:8,padding:'8px 14px',background:b.badge_color+'15',border:'2px solid'+b.badge_color,borderRadius:10}}>
                <span style={{fontSize:20}}>{b.badge_icon||'🏆'}</span>
                <div>
                  <div style={{fontWeight:700,fontSize:13,color:b.badge_color}}>{b.badge_name}</div>
                  <div style={{fontSize:11,color:'#64748b'}}>{b.reason}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className='card'>
        <h3 style={{marginBottom:14,fontWeight:700}}>🔔 Notifications</h3>
        {notifs.length===0 ? <p style={{color:'#94a3b8'}}>No notifications</p> : (
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            {notifs.map(n => (
              <div key={n.id} style={{display:'flex',gap:12,padding:'10px 14px',background:n.is_read?'#f8fafc':'#eef0ff',borderRadius:8,borderLeft:'3px solid',borderLeftColor:n.is_read?'#e2e8f0':'#4f46e5'}}>
                <div style={{flex:1}}>
                  <div style={{fontWeight:600,fontSize:14}}>{n.title}</div>
                  <div style={{fontSize:12,color:'#64748b',marginTop:2}}>{n.message}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
