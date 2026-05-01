import React,{useState,useEffect} from 'react';
import {Outlet,NavLink,useNavigate} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
import API from '../utils/api';
import '../styles/global.css';

export default function Layout(){
  const {user,logout}=useAuth();
  const navigate=useNavigate();
  const [unread,setUnread]=useState(0);

  useEffect(()=>{
    const fetch=()=>API.get('/notifications').then(r=>setUnread(r.data.filter(n=>!n.is_read).length)).catch(()=>{});
    fetch();
    const iv=setInterval(fetch,30000);
    return ()=>clearInterval(iv);
  },[]);

  const handleLogout=()=>{logout();navigate('/login');};

  const teacherLinks=[
    {to:'/teacher/dashboard',  icon:'🏠', label:'Dashboard'},
    {to:'/teacher/students',   icon:'👨‍🎓', label:'Students'},
    {to:'/teacher/assignments',icon:'📝', label:'Assignments'},
    {to:'/teacher/quiz',       icon:'🧠', label:'Quiz'},
    {to:'/teacher/resources',  icon:'📚', label:'Resources'},
    {to:'/teacher/results',    icon:'📊', label:'Exam Results'},
    {to:'/teacher/attendance', icon:'✅', label:'Attendance'},
    {to:'/teacher/alumni',     icon:'🎓', label:'Alumni'},      // ← NEW
    {to:'/announcements',      icon:'📢', label:'Announcements'},
    {to:'/messages',           icon:'💬', label:'Messages'},
  ];

  const studentLinks=[
    {to:'/student/dashboard',  icon:'🏠', label:'Dashboard'},
    {to:'/student/assignments',icon:'📝', label:'Assignments'},
    {to:'/student/quiz',       icon:'🧠', label:'Quiz'},
    {to:'/student/resources',  icon:'📚', label:'Resources'},
    {to:'/student/results',    icon:'📊', label:'My Results'},
    {to:'/student/badges',     icon:'🏆', label:'My Badges'},
    {to:'/student/goals',      icon:'🎯', label:'My Goals'},
    {to:'/student/alumni',     icon:'🎓', label:'Alumni'},      // ← NEW
    {to:'/announcements',      icon:'📢', label:'Announcements'},
    {to:'/messages',           icon:'💬', label:'Messages'},
  ];

  const parentLinks=[
    {to:'/parent/dashboard',icon:'🏠',label:'Dashboard'},
    {to:'/announcements',   icon:'📢',label:'Announcements'},
    {to:'/messages',        icon:'💬',label:'Messages'},
  ];

  const links=user?.role==='teacher'?teacherLinks:user?.role==='student'?studentLinks:parentLinks;

  return(
    <div className='app-layout'>
      <aside className='sidebar'>
        <div className='sidebar-logo'>🏫 SchoolMS</div>
        <div className='sidebar-user'>
          <div className='name'>{user?.full_name||user?.fullName}</div>
          <div className='meta'>{user?.role?.charAt(0).toUpperCase()+user?.role?.slice(1)}{user?.class?' · Class '+user.class:''}{user?.section?'-'+user.section:''}</div>
        </div>
        <nav className='sidebar-nav'>
          {links.map(link=>(
            <NavLink key={link.to} to={link.to} className={({isActive})=>isActive?'active':''}>
              <span>{link.icon}</span>
              <span>{link.label}</span>
              {link.to==='/messages'&&unread>0&&<span style={{marginLeft:'auto',background:'#ef4444',borderRadius:10,padding:'1px 6px',fontSize:10,fontWeight:700}}>{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className='sidebar-bottom'>
          <NavLink to='/profile' className={({isActive})=>isActive?'active':''}>
            <span>👤</span><span>Profile</span>
          </NavLink>
          <button onClick={handleLogout}>
            <span>🚪</span><span>Logout</span>
          </button>
        </div>
      </aside>
      <main className='main-content'>
        <Outlet />
      </main>
    </div>
  );
}