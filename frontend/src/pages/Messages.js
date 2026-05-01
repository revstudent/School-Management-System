import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import API from '../utils/api';

export default function Messages() {
  const { user } = useAuth();
  const [contacts, setContacts] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const bottomRef = useRef();

  useEffect(() => {
    API.get('/messages/contacts').then(r => setContacts(r.data)).catch(()=>{});
    API.get('/users').then(r => setAllUsers(r.data)).catch(()=>{});
  }, []);

  useEffect(() => {
    if (!selected) return;
    const fetch = () => API.get('/messages/conversation/'+selected.id).then(r => setMessages(r.data)).catch(()=>{});
    fetch();
    const iv = setInterval(fetch, 5000);
    return () => clearInterval(iv);
  }, [selected]);

  useEffect(() => { bottomRef.current?.scrollIntoView({behavior:'smooth'}); }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || !selected) return;
    try {
      await API.post('/messages', { receiverId: selected.id, content: text });
      setText('');
      const r = await API.get('/messages/conversation/'+selected.id);
      setMessages(r.data);
      if (!contacts.find(c=>c.id===selected.id)) setContacts(prev=>[selected,...prev]);
    } catch {}
  };

  const filtered = search ? allUsers.filter(u => u.full_name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase())) : contacts;

  return (
    <div style={{display:'flex',height:'calc(100vh - 0px)',marginLeft:0}}>
      {/* Contact list */}
      <div style={{width:280,borderRight:'1px solid #e2e8f0',display:'flex',flexDirection:'column',background:'white'}}>
        <div style={{padding:'20px 16px',borderBottom:'1px solid #e2e8f0'}}>
          <h2 style={{fontWeight:800,marginBottom:12}}>💬 Messages</h2>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder='Search or start new chat...'
            style={{width:'100%',padding:'9px 12px',border:'1.5px solid #e2e8f0',borderRadius:8,fontSize:13,outline:'none',boxSizing:'border-box'}} />
        </div>
        <div style={{flex:1,overflowY:'auto'}}>
          {filtered.map(c => (
            <div key={c.id} onClick={()=>{setSelected(c);setSearch('');}}
              style={{display:'flex',alignItems:'center',gap:10,padding:'12px 16px',cursor:'pointer',background:selected?.id===c.id?'#eef0ff':'white',borderBottom:'1px solid #f1f5f9',transition:'background 0.15s'}}>
              <div style={{width:40,height:40,borderRadius:'50%',background:'linear-gradient(135deg,#4f46e5,#7c3aed)',display:'flex',alignItems:'center',justifyContent:'center',color:'white',fontWeight:700,fontSize:16,flexShrink:0}}>
                {(c.full_name||c.fullName||'?')[0].toUpperCase()}
              </div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontWeight:600,fontSize:13,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{c.full_name||c.fullName}</div>
                <div style={{fontSize:11,color:'#64748b'}}>{c.role} {c.subject?'- '+c.subject:''}</div>
              </div>
              {c.unread>0 && <div style={{background:'#ef4444',color:'white',borderRadius:'50%',width:18,height:18,fontSize:10,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700}}>{c.unread}</div>}
            </div>
          ))}
        </div>
      </div>

      {/* Chat area */}
      <div style={{flex:1,display:'flex',flexDirection:'column',background:'#f8fafc'}}>
        {!selected ? (
          <div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:12,color:'#94a3b8'}}>
            <div style={{fontSize:56}}>💬</div>
            <h3 style={{color:'#64748b'}}>Select a contact to start messaging</h3>
            <p style={{fontSize:13}}>Search above to find teachers or classmates</p>
          </div>
        ) : (
          <>
            <div style={{padding:'16px 20px',background:'white',borderBottom:'1px solid #e2e8f0',display:'flex',alignItems:'center',gap:12}}>
              <div style={{width:40,height:40,borderRadius:'50%',background:'linear-gradient(135deg,#4f46e5,#7c3aed)',display:'flex',alignItems:'center',justifyContent:'center',color:'white',fontWeight:700}}>
                {(selected.full_name||selected.fullName||'?')[0].toUpperCase()}
              </div>
              <div>
                <div style={{fontWeight:700}}>{selected.full_name||selected.fullName}</div>
                <div style={{fontSize:12,color:'#64748b'}}>{selected.role} {selected.subject?'- '+selected.subject:''}</div>
              </div>
            </div>
            <div style={{flex:1,overflowY:'auto',padding:'20px',display:'flex',flexDirection:'column',gap:10}}>
              {messages.map(m => {
                const mine = m.sender_id === user?.id;
                return (
                  <div key={m.id} style={{display:'flex',justifyContent:mine?'flex-end':'flex-start'}}>
                    <div style={{maxWidth:'70%',padding:'10px 14px',borderRadius:mine?'18px 18px 4px 18px':'18px 18px 18px 4px',background:mine?'#4f46e5':'white',color:mine?'white':'#1e293b',fontSize:14,boxShadow:'0 1px 4px rgba(0,0,0,0.08)',lineHeight:1.5}}>
                      {m.content}
                      <div style={{fontSize:10,opacity:0.6,marginTop:4,textAlign:'right'}}>{new Date(m.created_at*1000).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
            <form onSubmit={send} style={{padding:'16px 20px',background:'white',borderTop:'1px solid #e2e8f0',display:'flex',gap:10}}>
              <input value={text} onChange={e=>setText(e.target.value)} placeholder={'Message '+(selected.full_name||selected.fullName||'')+'...'} 
                style={{flex:1,padding:'12px 16px',border:'1.5px solid #e2e8f0',borderRadius:24,fontSize:14,outline:'none',fontFamily:'inherit'}} />
              <button type='submit' disabled={!text.trim()} style={{padding:'10px 20px',background:'#4f46e5',color:'white',border:'none',borderRadius:24,fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>Send</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
