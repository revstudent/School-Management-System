import React,{useState,useEffect} from 'react';
import API from '../../utils/api';
export default function ParentDashboard(){
  const[data,setData]=useState({});
  const[results,setResults]=useState([]);
  const[att,setAtt]=useState(null);
  useEffect(()=>{
    API.get('/dashboard/parent').then(r=>setData(r.data)).catch(()=>{});
    API.get('/results/student').then(r=>setResults(r.data.slice(0,5))).catch(()=>{});
    API.get('/attendance/student').then(r=>setAtt(r.data.stats)).catch(()=>{});
  }, []);
  const child=data.child;
  if(!child&&!data.attendancePercentage)return(<div className='page-content'><div className='empty-state'><div className='emoji'>👨‍👩‍👦</div><h3>No child linked</h3><p>Register with your child email to see their progress</p></div></div>);
  return(<div className='page-content'>
    <h1 className='page-title'>Parent Dashboard</h1>
    {child&&<div className='card' style={{marginBottom:20}}>
      <h3 style={{marginBottom:12,fontWeight:700}}>Your Child</h3>
      <div style={{display:'flex',gap:12,alignItems:'center'}}>
        <div style={{width:52,height:52,borderRadius:'50%',background:'linear-gradient(135deg,#4f46e5,#7c3aed)',display:'flex',alignItems:'center',justifyContent:'center',color:'white',fontWeight:800,fontSize:20}}>{(child.full_name||'?')[0]}</div>
        <div><div style={{fontWeight:700,fontSize:16}}>{child.full_name}</div><div style={{fontSize:13,color:'#64748b'}}>Class {child.class}{child.section?' - '+child.section:''}</div></div>
      </div>
    </div>}
    <div className='stat-grid'>
      {[{label:'Attendance',val:(data.attendancePercentage||0)+'%',icon:'✅',color:'#10b981'},{label:'Avg Score',val:(data.avgScore||0)+'%',icon:'📊',color:'#4f46e5'},{label:'Badges',val:data.badgesEarned||0,icon:'🏆',color:'#f59e0b'}].map(c=>(
        <div key={c.label} className='stat-card'><div style={{fontSize:28,marginBottom:6}}>{c.icon}</div><div className='stat-val' style={{color:c.color}}>{c.val}</div><div className='stat-label'>{c.label}</div></div>
      ))}
    </div>
    {results.length>0&&<div className='card'>
      <h3 style={{marginBottom:14,fontWeight:700}}>Recent Results</h3>
      {results.map(r=><div key={r.id} style={{display:'flex',justifyContent:'space-between',padding:'10px 0',borderBottom:'1px solid #f1f5f9'}}>
        <div><div style={{fontWeight:600}}>{r.exam_name}</div><div style={{fontSize:12,color:'#64748b'}}>{r.subject}</div></div>
        <div style={{fontWeight:700,color:r.marks_obtained/r.max_marks>=0.8?'#16a34a':r.marks_obtained/r.max_marks>=0.5?'#d97706':'#dc2626'}}>{r.marks_obtained}/{r.max_marks}</div>
      </div>)}
    </div>}
  </div>);
}
