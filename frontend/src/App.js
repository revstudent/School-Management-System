import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import TeacherDashboard from './pages/teacher/Dashboard';
import TeacherQuiz from './pages/teacher/Quiz';
import TeacherAssignments from './pages/teacher/Assignments';
import TeacherResources from './pages/teacher/Resources';
import TeacherStudents from './pages/teacher/Students';
import TeacherResults from './pages/teacher/Results';
import TeacherAttendance from './pages/teacher/Attendance';
import StudentDashboard from './pages/student/Dashboard';
import StudentQuiz from './pages/student/Quiz';
import StudentAssignments from './pages/student/Assignments';
import StudentResources from './pages/student/Resources';
import StudentResults from './pages/student/Results';
import StudentBadges from './pages/student/Badges';
import StudentGoals from './pages/student/Goals';
import Messages from './pages/Messages';
import Announcements from './pages/Announcements';
import ParentDashboard from './pages/parent/Dashboard';
import Profile from './pages/Profile';
import Alumni from './components/Alumni/Alumni';   // ← NEW
import './styles/global.css';

function PrivateRoute({ children, role }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:'100vh'}}>Loading...</div>;
  if (!user) return <Navigate to='/login' />;
  if (role && user.role !== role) return <Navigate to={'/' + user.role + '/dashboard'} />;
  return children;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path='/login' element={<Login />} />
      <Route path='/register' element={<Register />} />
      <Route path='/' element={<Navigate to={user ? '/' + user.role + '/dashboard' : '/login'} />} />
      <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route path='/teacher/dashboard'  element={<PrivateRoute role='teacher'><TeacherDashboard /></PrivateRoute>} />
        <Route path='/teacher/quiz'       element={<PrivateRoute role='teacher'><TeacherQuiz /></PrivateRoute>} />
        <Route path='/teacher/assignments'element={<PrivateRoute role='teacher'><TeacherAssignments /></PrivateRoute>} />
        <Route path='/teacher/resources'  element={<PrivateRoute role='teacher'><TeacherResources /></PrivateRoute>} />
        <Route path='/teacher/students'   element={<PrivateRoute role='teacher'><TeacherStudents /></PrivateRoute>} />
        <Route path='/teacher/results'    element={<PrivateRoute role='teacher'><TeacherResults /></PrivateRoute>} />
        <Route path='/teacher/attendance' element={<PrivateRoute role='teacher'><TeacherAttendance /></PrivateRoute>} />
        <Route path='/teacher/alumni'     element={<PrivateRoute role='teacher'><Alumni currentUser={user} /></PrivateRoute>} />  {/* ← NEW */}

        <Route path='/student/dashboard'  element={<PrivateRoute role='student'><StudentDashboard /></PrivateRoute>} />
        <Route path='/student/quiz'       element={<PrivateRoute role='student'><StudentQuiz /></PrivateRoute>} />
        <Route path='/student/assignments'element={<PrivateRoute role='student'><StudentAssignments /></PrivateRoute>} />
        <Route path='/student/resources'  element={<PrivateRoute role='student'><StudentResources /></PrivateRoute>} />
        <Route path='/student/results'    element={<PrivateRoute role='student'><StudentResults /></PrivateRoute>} />
        <Route path='/student/badges'     element={<PrivateRoute role='student'><StudentBadges /></PrivateRoute>} />
        <Route path='/student/goals'      element={<PrivateRoute role='student'><StudentGoals /></PrivateRoute>} />
        <Route path='/student/alumni'     element={<PrivateRoute role='student'><Alumni currentUser={user} /></PrivateRoute>} />  {/* ← NEW */}

        <Route path='/parent/dashboard'   element={<PrivateRoute role='parent'><ParentDashboard /></PrivateRoute>} />
        <Route path='/messages'           element={<Messages />} />
        <Route path='/announcements'      element={<Announcements />} />
        <Route path='/profile'            element={<Profile />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}