import React,{useState,useEffect} from 'react';
import API from '../../utils/api';
export default function StudentResults(){
  const[results,setResults]=useState([]);
  useEffect(()=>{API.get('/results/student').then(r=>setResults(r.data)).catch(()=>{});}, []);
  const pct=(m,mx)=>mx>0?Math.round((m/mx)*100):0;
  const sc=(p)=>p>=80?'#16a34a':p>=50?'#d97706':'#dc2626';
  const avg=results.length?Math.round(results.reduce((s,r)=>s+pct(r.marks_obtained,r.max_marks),0)/results.length):0;
  return(<div className='page-content'>
    <h1 className='page-title'>📊 My Results</h1>
    {results.length>0&&<div className='stat-grid' style={{marginBottom:24}}>
      <div className='stat-card'><div className='stat-val' style={{color:'#4f46e5'}}>{results.length}</div><div className='stat-label'>Total Results</div></div>
      <div className='stat-card'><div className='stat-val' style={{color:sc(avg)}}>{avg}%</div><div className='stat-label'>Average Score</div></div>
      <div className='stat-card'><div className='stat-val' style={{color:'#16a34a'}}>{results.filter(r=>pct(r.marks_obtained,r.max_marks)>=80).length}</div><div className='stat-label'>Above 80%</div></div>
    </div>}
    {results.length===0?<div className='empty-state'><div className='emoji'>📊</div><h3>No results published yet</h3><p>Your teacher will publish results here</p></div>:(
      <div style={{display:'flex',flexDirection:'column',gap:12}}>
        {results.map(r=>{const p=pct(r.marks_obtained,r.max_marks);return(
          <div key={r.id} className='card'>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',flexWrap:'wrap',gap:12}}>
              <div>
                <h3 style={{fontWeight:700,marginBottom:6}}>{r.exam_name}</h3>
                <div style={{display:'flex',flexWrap:'wrap',gap:6,fontSize:12}}>
                  <span className='badge badge-purple'>{r.subject}</span>
                  <span className='badge badge-blue'>Class {r.class}</span>
                  <span style={{color:'#64748b',fontSize:11}}>By {r.teacher_name}</span>
                  {r.exam_date&&<span style={{color:'#94a3b8',fontSize:11}}>{new Date(r.exam_date*1000).toLocaleDateString()}</span>}
                </div>
              </div>
              <div style={{display:'flex',alignItems:'center',gap:12}}>
                <div style={{textAlign:'right'}}>
                  <div style={{fontSize:22,fontWeight:800}}>{r.marks_obtained}/{r.max_marks}</div>
                  <div style={{fontSize:11,color:'#64748b'}}>marks</div>
                </div>
                <div style={{width:52,height:52,borderRadius:'50%',border:'3px solid'+sc(p),display:'flex',alignItems:'center',justifyContent:'center',fontWeight:800,fontSize:14,color:sc(p)}}>{p}%</div>
              </div>
            </div>
            {(r.grade||r.remarks)&&<div style={{marginTop:12,padding:'10px 14px',background:'#f8fafc',borderRadius:8,fontSize:13}}>
              {r.grade&&<span>Grade: <strong>{r.grade}</strong> · </span>}{r.remarks}
            </div>}
          </div>
        );})}
      </div>
    )}
  </div>);
}
