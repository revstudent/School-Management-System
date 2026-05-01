import React,{useState,useEffect} from 'react';
import API from '../../utils/api';
export default function StudentGoals(){
  const[goals,setGoals]=useState([]);
  const[form,setForm]=useState({title:'',description:'',targetDate:''});
  const[show,setShow]=useState(false);
  const load=()=>API.get('/goals').then(r=>setGoals(r.data)).catch(()=>{});
  useEffect(()=>{load();}, []);
  const create=async(e)=>{e.preventDefault();try{await API.post('/goals',form);setShow(false);setForm({title:'',description:'',targetDate:''});load();}catch(err){alert(err.response?.data?.message||'Failed');}};
  const update=async(id,status,progress)=>{await API.put('/goals/'+id,{status,progress});load();};
  const del=async(id)=>{if(!window.confirm('Delete?'))return;await API.delete('/goals/'+id);load();};
  const colors={active:'#4f46e5',completed:'#16a34a',paused:'#d97706'};
  return(<div className='page-content'>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:24}}>
      <div><h1 className='page-title'>🎯 My Goals</h1><p className='page-sub'>Track your academic goals</p></div>
      <button className='btn btn-primary' onClick={()=>setShow(s=>!s)}>{show?'Cancel':'+ New Goal'}</button>
    </div>
    {show&&<div className='card' style={{marginBottom:20}}>
      <h3 style={{marginBottom:16}}>Create Goal</h3>
      <form onSubmit={create}>
        <div className='form-group'><label>Goal Title</label><input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder='e.g. Score 90% in Maths' required/></div>
        <div className='form-group'><label>Description</label><textarea rows={2} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder='Details about your goal'/></div>
        <div className='form-group'><label>Target Date</label><input type='date' value={form.targetDate} onChange={e=>setForm({...form,targetDate:e.target.value})}/></div>
        <button type='submit' className='btn btn-primary'>Create Goal</button>
      </form>
    </div>}
    {goals.length===0?<div className='empty-state'><div className='emoji'>🎯</div><h3>No goals yet</h3><p>Set academic goals to track your progress</p></div>:(
      <div style={{display:'flex',flexDirection:'column',gap:12}}>
        {goals.map(g=>(
          <div key={g.id} className='card'>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',flexWrap:'wrap',gap:12}}>
              <div style={{flex:1}}>
                <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:6}}>
                  <h3 style={{fontWeight:700}}>{g.title}</h3>
                  <span style={{padding:'3px 10px',borderRadius:20,fontSize:11,fontWeight:700,background:(colors[g.status]||'#94a3b8')+'20',color:colors[g.status]||'#94a3b8'}}>{g.status}</span>
                </div>
                {g.description&&<p style={{fontSize:13,color:'#64748b',marginBottom:10}}>{g.description}</p>}
                <div style={{marginBottom:10}}>
                  <div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:'#64748b',marginBottom:4}}><span>Progress</span><span>{g.progress||0}%</span></div>
                  <div style={{background:'#e2e8f0',borderRadius:4,height:8,overflow:'hidden'}}><div style={{width:(g.progress||0)+'%',height:'100%',background:colors[g.status]||'#4f46e5',borderRadius:4,transition:'width 0.3s'}}/></div>
                </div>
                {g.target_date&&<div style={{fontSize:12,color:'#94a3b8'}}>Target: {new Date(g.target_date*1000).toLocaleDateString()}</div>}
              </div>
              <div style={{display:'flex',flexDirection:'column',gap:8,alignItems:'flex-end'}}>
                <input type='range' min='0' max='100' value={g.progress||0} onChange={e=>update(g.id,g.status,e.target.value)} style={{width:120}}/>
                <div style={{display:'flex',gap:6}}>
                  {['active','completed','paused'].map(s=>(
                    <button key={s} onClick={()=>update(g.id,s,g.progress||0)} style={{padding:'4px 10px',border:'2px solid',borderColor:g.status===s?colors[s]:'#e2e8f0',borderRadius:8,background:g.status===s?colors[s]+'15':'white',cursor:'pointer',fontSize:11,fontWeight:600,color:g.status===s?colors[s]:'#64748b',fontFamily:'inherit'}}>{s}</button>
                  ))}
                  <button className='btn btn-sm btn-danger' onClick={()=>del(g.id)}>🗑</button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>);
}
