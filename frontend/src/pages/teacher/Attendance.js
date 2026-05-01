import React,{useState,useEffect} from 'react';
import API from '../../utils/api';
export default function TeacherAttendance(){
  const[students,setStudents]=useState([]);
  const[records,setRecords]=useState({});
  const[date,setDate]=useState(new Date().toISOString().split('T')[0]);
  const[cls,setCls]=useState('');
  const[subject,setSubject]=useState('');
  const[saved,setSaved]=useState(false);

  const fetch=()=>{
    if(!cls)return;
    API.get('/users/students?class='+cls).then(r=>{
      setStudents(r.data);
      const init={};r.data.forEach(s=>{init[s.id]='present';});
      setRecords(init);
    }).catch(()=>{});
  };
  useEffect(()=>{fetch();},[cls]);

  const save=async()=>{
    const arr=students.map(s=>({studentId:s.id,status:records[s.id]||'present'}));
    try{
      await API.post('/attendance',{records:arr,date,subject,class:cls});
      setSaved(true);setTimeout(()=>setSaved(false),3000);
    }catch(err){alert(err.response?.data?.message||'Failed');}
  };

  const toggle=(id,status)=>setRecords(p=>({...p,[id]:status}));

  return(<div className='page-content'>
    <h1 className='page-title'>✅ Attendance</h1>
    <div style={{display:'flex',gap:12,marginBottom:20,flexWrap:'wrap',alignItems:'center'}}>
      <input type='date' value={date} onChange={e=>setDate(e.target.value)} style={{padding:'9px 12px',border:'1.5px solid #e2e8f0',borderRadius:8,outline:'none',fontSize:14}}/>
      <select value={cls} onChange={e=>setCls(e.target.value)} style={{padding:'9px 12px',border:'1.5px solid #e2e8f0',borderRadius:8,outline:'none',fontSize:14}}>
        <option value=''>-- Select Class --</option>
        {['6','7','8','9','10','11','12'].map(c=><option key={c}>{c}</option>)}
      </select>
      <input value={subject} onChange={e=>setSubject(e.target.value)} placeholder='Subject (optional)' style={{padding:'9px 12px',border:'1.5px solid #e2e8f0',borderRadius:8,outline:'none',fontSize:14,width:180}}/>
    </div>
    {students.length>0&&(<>
      <div style={{display:'flex',gap:10,marginBottom:16}}>
        <button className='btn btn-sm btn-success' onClick={()=>setRecords(Object.fromEntries(students.map(s=>[s.id,'present'])))}>✅ All Present</button>
        <button className='btn btn-sm btn-danger' onClick={()=>setRecords(Object.fromEntries(students.map(s=>[s.id,'absent'])))}>❌ All Absent</button>
        <button className='btn btn-primary' onClick={save}>💾 Save Attendance</button>
        {saved&&<span style={{color:'#16a34a',fontWeight:700,alignSelf:'center'}}>✓ Saved!</span>}
      </div>
      <div style={{background:'white',border:'1px solid #e2e8f0',borderRadius:12,overflow:'hidden'}}>
        {students.map((s,i)=>(
          <div key={s.id} style={{display:'flex',alignItems:'center',padding:'14px 20px',borderTop:i?'1px solid #f1f5f9':'none',gap:12}}>
            <div style={{width:36,height:36,borderRadius:'50%',background:'linear-gradient(135deg,#4f46e5,#7c3aed)',display:'flex',alignItems:'center',justifyContent:'center',color:'white',fontWeight:700,fontSize:14,flexShrink:0}}>
              {(s.full_name||'?')[0].toUpperCase()}
            </div>
            <div style={{flex:1}}>
              <div style={{fontWeight:600}}>{s.full_name}</div>
              <div style={{fontSize:12,color:'#94a3b8'}}>Roll #{s.roll_number||'-'}</div>
            </div>
            <div style={{display:'flex',gap:8}}>
              {[['present','✅ Present','#16a34a','#dcfce7'],['absent','❌ Absent','#dc2626','#fee2e2'],['late','⏰ Late','#d97706','#fef3c7']].map(([st,label,col,bg])=>(
                <button key={st} onClick={()=>toggle(s.id,st)} style={{padding:'6px 14px',border:'2px solid',borderColor:records[s.id]===st?col:'#e2e8f0',borderRadius:8,background:records[s.id]===st?bg:'white',cursor:'pointer',fontWeight:600,fontSize:12,color:records[s.id]===st?col:'#94a3b8',fontFamily:'inherit',transition:'all 0.15s'}}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>)}
    {!cls&&<div className='empty-state'><div className='emoji'>✅</div><h3>Select a class to mark attendance</h3></div>}
  </div>);
}
