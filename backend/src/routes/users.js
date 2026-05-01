const express = require('express');
const router = express.Router();
const { run, get, all, uuidv4 } = require('../database');
const { auth, roleCheck } = require('../middleware/auth');

// Get all users (role-filtered)
router.get('/', auth, async (req, res) => {
  let users;
  if (req.user.role === 'teacher') {
    users = await all('SELECT id,full_name,email,role,class,section,subject,roll_number FROM users WHERE id!=? ORDER BY role,full_name', [req.user.id]);
  } else if (req.user.role === 'student') {
    users = await all('SELECT id,full_name,email,role,class,section,subject FROM users WHERE role="teacher"', []);
  } else {
    users = await all('SELECT id,full_name,email,role FROM users WHERE role="teacher"', []);
  }
  res.json(users.map(u => ({ ...u, fullName: u.full_name })));
});

// Get students list (teacher)
router.get('/students', auth, roleCheck('teacher'), async (req, res) => {
  const { class: cls, section } = req.query;
  let sql = 'SELECT id,full_name,email,class,section,roll_number FROM users WHERE role="student"';
  const params = [];
  if (cls) { sql += ' AND class=?'; params.push(cls); }
  if (section) { sql += ' AND section=?'; params.push(section); }
  const students = await all(sql + ' ORDER BY full_name', params);
  res.json(students.map(s => ({ ...s, fullName: s.full_name })));
});

// Get teachers list (student can see to message)
router.get('/teachers', auth, async (req, res) => {
  const teachers = await all('SELECT id,full_name,email,subject FROM users WHERE role="teacher" ORDER BY full_name', []);
  res.json(teachers.map(t => ({ ...t, fullName: t.full_name })));
});

module.exports = router;
