import React,{useState,useEffect} from 'react';
import API from '../../utils/api';
export default function TeacherResults(){
  const[results,setResults]=useState([]);
  const[students,setStudents]=useState([]);
  const[show,setShow]=useState(false);
  const[notif,setNotif]=useState('');
  const[form,setForm]=useState({studentId:'',examName:'',subject:'',class:'',marksObtained:'',maxMarks:'100',grade:'',remarks:'',published:false});
  
  const load=()=>API.get('/results/teacher').then(r=>setResults(r.data)).catch(()=>{});
  useEffect(()=>{load();API.get('/users/students').then(r=>setStudents(r.data)).catch(()=>{});}, []);
  
  const submit=async(e)=>{
    e.preventDefault();
    try{await API.post('/results',form);toast('Result added!');setShow(false);setForm({studentId:'',examName:'',subject:'',class:'',marksObtained:'',maxMarks:'100',grade:'',remarks:'',published:false});load();}
    catch(err){alert(err.response?.data?.message||'Failed');}
  };
  const publish=async(id)=>{await API.put('/results/'+id+'/publish');toast('Published!');load();};
  const del=async(id)=>{if(!window.confirm('Delete?'))return;await API.delete('/results/'+id);load();};
  const toast=(m)=>{setNotif(m);setTimeout(()=>setNotif(''),4000);};
  const pct=(m,mx)=>mx>0?Math.round((m/mx)*100):0;
  const sc=(p)=>p>=80?'#16a34a':p>=50?'#d97706':'#dc2626';

  return(<div className='page-content'>
    {notif&&<div className='notif-toast'>{notif}</div>}
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:24}}>
      <div><h1 className='page-title'>📊 Exam Results</h1><p className='page-sub'>Add and publish student results</p></div>
      <button className='btn btn-primary' onClick={()=>setShow(s=>!s)}>{show?'Cancel':'+ Add Result'}</button>
    </div>
    {show&&<div className='card' style={{marginBottom:20}}>
      <h3 style={{marginBottom:16}}>Add New Result</h3>
      <form onSubmit={submit}>
        <div className='form-row'>
          <div className='form-group'><label>Student *</label><select value={form.studentId} onChange={e=>setForm({...form,studentId:e.target.value})} required><option value=''>Select student</option>{students.map(s=><option key={s.id} value={s.id}>{s.full_name} - Class {s.class}</option>)}</select></div>
          <div className='form-group'><label>Exam Name *</label><input value={form.examName} onChange={e=>setForm({...form,examName:e.target.value})} placeholder='Mid Term / Final Exam' required/></div>
        </div>
        <div className='form-row'>
          <div className='form-group'><label>Subject *</label><input value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})} required/></div>
          <div className='form-group'><label>Class *</label><input value={form.class} onChange={e=>setForm({...form,class:e.target.value})} placeholder='10' required/></div>
        </div>
        <div className='form-row'>
          <div className='form-group'><label>Marks Obtained *</label><input type='number' value={form.marksObtained} onChange={e=>setForm({...form,marksObtained:e.target.value})} required/></div>
          <div className='form-group'><label>Max Marks</label><input type='number' value={form.maxMarks} onChange={e=>setForm({...form,maxMarks:e.target.value})}/></div>
        </div>
        <div className='form-row'>
          <div className='form-group'><label>Grade</label><select value={form.grade} onChange={e=>setForm({...form,grade:e.target.value})}><option value=''>-</option>{['A+','A','B+','B','C+','C','D','F'].map(g=><option key={g}>{g}</option>)}</select></div>
          <div className='form-group'><label>Remarks</label><input value={form.remarks} onChange={e=>setForm({...form,remarks:e.target.value})} placeholder='Optional feedback'/></div>
        </div>
        <label style={{display:'flex',alignItems:'center',gap:8,marginBottom:16,cursor:'pointer',fontWeight:600,fontSize:13}}>
          <input type='checkbox' checked={form.published} onChange={e=>setForm({...form,published:e.target.checked})}/> Publish immediately (student gets notified)
        </label>
        <button type='submit' className='btn btn-primary'>Add Result</button>
      </form>
    </div>}
    <div style={{background:'white',border:'1px solid #e2e8f0',borderRadius:12,overflow:'auto'}}>
      {results.length===0?<div className='empty-state'><div className='emoji'>📊</div><h3>No results yet</h3></div>:(
        <table style={{width:'100%',borderCollapse:'collapse',minWidth:700}}>
          <thead><tr style={{background:'#f8fafc'}}>{['Student','Subject','Exam','Score','%','Grade','Status',''].map(h=><th key={h} style={{padding:'12px 14px',textAlign:'left',fontSize:11,fontWeight:700,color:'#64748b',textTransform:'uppercase'}}>{h}</th>)}</tr></thead>
          <tbody>{results.map(r=>{const p=pct(r.marks_obtained,r.max_marks);return(<tr key={r.id} style={{borderTop:'1px solid #f1f5f9'}}>
            <td style={{padding:'12px 14px',fontWeight:600}}>{r.student_name}</td>
            <td style={{padding:'12px 14px'}}>{r.subject}</td>
            <td style={{padding:'12px 14px',color:'#64748b'}}>{r.exam_name}</td>
            <td style={{padding:'12px 14px',fontWeight:700}}>{r.marks_obtained}/{r.max_marks}</td>
            <td style={{padding:'12px 14px'}}><span style={{padding:'3px 10px',borderRadius:20,fontSize:11,fontWeight:700,background:sc(p)+'20',color:sc(p)}}>{p}%</span></td>
            <td style={{padding:'12px 14px'}}>{r.grade||'-'}</td>
            <td style={{padding:'12px 14px'}}><span className={'badge '+(r.published?'badge-green':'badge-yellow')}>{r.published?'✅ Published':'📝 Draft'}</span></td>
            <td style={{padding:'12px 14px',display:'flex',gap:6}}>
              {!r.published&&<button className='btn btn-sm btn-primary' onClick={()=>publish(r.id)}>Publish</button>}
              <button className='btn btn-sm btn-danger' onClick={()=>del(r.id)}>🗑</button>
            </td>
          </tr>);})}</tbody>
        </table>
      )}
    </div>
  </div>);
}
