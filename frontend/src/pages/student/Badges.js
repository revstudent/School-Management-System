import React,{useState,useEffect} from 'react';
import API from '../../utils/api';
export default function StudentBadges(){
  const[badges,setBadges]=useState([]);
  useEffect(()=>{API.get('/badges/me').then(r=>setBadges(r.data)).catch(()=>{});}, []);
  return(<div className='page-content'>
    <h1 className='page-title'>🏆 My Badges</h1>
    <p className='page-sub'>Badges awarded by your teachers for outstanding performance</p>
    {badges.length===0?<div className='empty-state'><div className='emoji'>🏆</div><h3>No badges yet</h3><p>Excel in your quizzes and assignments to earn badges!</p></div>:(
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))',gap:16}}>
        {badges.map(b=>(
          <div key={b.id} style={{background:'white',border:'2px solid'+(b.badge_color||'#f59e0b'),borderRadius:16,padding:24,textAlign:'center',boxShadow:'0 4px 16px '+(b.badge_color||'#f59e0b')+'25'}}>
            <div style={{fontSize:52,marginBottom:8}}>{b.badge_icon||'🏆'}</div>
            <h3 style={{fontWeight:800,fontSize:17,color:b.badge_color||'#f59e0b',marginBottom:6}}>{b.badge_name}</h3>
            <p style={{fontSize:13,color:'#64748b',lineHeight:1.5,marginBottom:12}}>{b.reason||'Great performance!'}</p>
            <div style={{fontSize:11,color:'#94a3b8'}}>Awarded by {b.given_by_name}<br/>{new Date((b.given_at||0)*1000).toLocaleDateString()}</div>
          </div>
        ))}
      </div>
    )}
  </div>);
}
