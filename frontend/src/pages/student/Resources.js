import React,{useState,useEffect} from 'react';
import API from '../../utils/api';
export default function StudentResources(){
  const[res,setRes]=useState([]);
  const[filter,setFilter]=useState('all');
  useEffect(()=>{API.get('/resources').then(r=>setRes(r.data)).catch(()=>{});}, []);
  const list=filter==='all'?res:res.filter(r=>filter==='results'?r.is_result:!r.is_result);
  return(<div className='page-content'>
    <h1 className='page-title'>📚 Resources</h1>
    <div style={{display:'flex',gap:8,marginBottom:20}}>
      {[['all','All'],['study','Study Materials'],['results','Results']].map(([v,l])=>(
        <button key={v} onClick={()=>setFilter(v)} style={{padding:'8px 18px',border:'2px solid',borderColor:filter===v?'#4f46e5':'#e2e8f0',borderRadius:20,background:filter===v?'#eef0ff':'white',color:filter===v?'#4f46e5':'#64748b',cursor:'pointer',fontWeight:600,fontSize:13,fontFamily:'inherit'}}>{l}</button>
      ))}
    </div>
    {list.length===0?<div className='empty-state'><div className='emoji'>📚</div><h3>No resources yet</h3></div>:(
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:16}}>
        {list.map(r=>(
          <div key={r.id} className='card'>
            <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:10}}>
              <div style={{fontSize:28}}>{r.is_result?'📊':r.type==='video'?'🎥':r.type==='link'?'🔗':'📄'}</div>
              {r.is_result&&<span className='badge badge-blue'>RESULT</span>}
            </div>
            <h3 style={{fontWeight:700,marginBottom:6,fontSize:15}}>{r.title}</h3>
            {r.description&&<p style={{fontSize:13,color:'#64748b',marginBottom:10,lineHeight:1.5}}>{r.description}</p>}
            <div style={{display:'flex',flexWrap:'wrap',gap:6,fontSize:11,marginBottom:12}}>
              <span className='badge badge-purple'>{r.subject}</span>
              <span className='badge badge-blue'>Class {r.class}</span>
              {r.deadline&&<span className='badge badge-yellow'>Due: {new Date(r.deadline*1000).toLocaleDateString()}</span>}
            </div>
            <div style={{display:'flex',gap:8}}>
              {r.file_url&&<a href={'http://localhost:5000'+r.file_url} target='_blank' rel='noreferrer' className='btn btn-sm btn-primary' style={{textDecoration:'none'}}>📎 Open</a>}
              {r.url&&<a href={r.url} target='_blank' rel='noreferrer' className='btn btn-sm btn-primary' style={{textDecoration:'none'}}>🔗 Visit</a>}
            </div>
            <div style={{fontSize:11,color:'#94a3b8',marginTop:10}}>By {r.teacher_name} · {new Date(r.created_at*1000).toLocaleDateString()}</div>
          </div>
        ))}
      </div>
    )}
  </div>);
}
