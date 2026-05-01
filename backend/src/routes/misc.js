const express = require('express');
const router = express.Router();
const { run, get, all, uuidv4 } = require('../database');
const { auth, roleCheck } = require('../middleware/auth');

// ─── NOTIFICATIONS ─────────────────────────────────────────────────────────
router.get('/notifications', auth, async (req, res) => {
  const notifs = await all('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50', [req.user.id]);
  res.json(notifs);
});
router.put('/notifications/:id/read', auth, async (req, res) => {
  await run('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
  res.json({ message: 'Marked read' });
});
router.put('/notifications/read-all', auth, async (req, res) => {
  await run('UPDATE notifications SET is_read=1 WHERE user_id=?', [req.user.id]);
  res.json({ message: 'All read' });
});

// ─── BADGES / REWARDS ──────────────────────────────────────────────────────
// Teacher: award badge manually
router.post('/badges', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const { studentId, badge_name, badge_icon, badge_color, reason } = req.body;
    if (!studentId || !badge_name) return res.status(400).json({ message: 'Student and badge name required' });
    const id = uuidv4();
    await run('INSERT INTO student_badges (id,student_id,given_by,badge_name,badge_icon,badge_color,reason) VALUES (?,?,?,?,?,?,?)',
      [id, studentId, req.user.id, badge_name, badge_icon || '🏆', badge_color || '#f59e0b', reason || 'Great performance!']);
    await run('INSERT INTO notifications (id,user_id,title,message,type) VALUES (?,?,?,?,?)',
      [uuidv4(), studentId, `🏆 Badge: ${badge_name}`, reason || 'Great performance!', 'badge']);
    res.status(201).json({ message: 'Badge awarded' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Get badges for a student (or self)
router.get('/badges/student/:id', auth, async (req, res) => {
  try {
    const badges = await all(`SELECT sb.*, u.full_name as given_by_name FROM student_badges sb
      JOIN users u ON sb.given_by=u.id WHERE sb.student_id=? ORDER BY sb.given_at DESC`, [req.params.id]);
    res.json(badges);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Teacher: see all badges they gave
router.get('/badges/teacher', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const badges = await all(`SELECT sb.*, u.full_name as student_name FROM student_badges sb
      JOIN users u ON sb.student_id=u.id WHERE sb.given_by=? ORDER BY sb.given_at DESC`, [req.user.id]);
    res.json(badges);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// My badges (student)
router.get('/badges/me', auth, roleCheck('student'), async (req, res) => {
  try {
    const badges = await all(`SELECT sb.*, u.full_name as given_by_name FROM student_badges sb
      JOIN users u ON sb.given_by=u.id WHERE sb.student_id=? ORDER BY sb.given_at DESC`, [req.user.id]);
    res.json(badges);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// ─── ATTENDANCE ─────────────────────────────────────────────────────────────
router.post('/attendance', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const { records, date, subject, class: cls } = req.body;
    for (const r of records) {
      const existing = await get('SELECT id FROM attendance WHERE student_id=? AND date=? AND subject=?', [r.studentId, date, subject || '']);
      if (existing) {
        await run('UPDATE attendance SET status=? WHERE id=?', [r.status, existing.id]);
      } else {
        await run('INSERT INTO attendance (id,student_id,teacher_id,date,status,subject,class) VALUES (?,?,?,?,?,?,?)',
          [uuidv4(), r.studentId, req.user.id, date, r.status, subject || '', cls || '']);
      }
    }
    res.json({ message: 'Attendance saved' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.get('/attendance/student', auth, async (req, res) => {
  let studentId = req.user.id;
  if (req.user.role === 'parent') {
    const child = await get('SELECT id FROM users WHERE parent_email=? AND role="student"', [req.user.email]);
    if (!child) return res.json({ records: [], stats: { total: 0, present: 0, absent: 0, percentage: 0 } });
    studentId = child.id;
  }
  const records = await all('SELECT a.*, u.full_name as teacher_name FROM attendance a JOIN users u ON a.teacher_id=u.id WHERE a.student_id=? ORDER BY a.date DESC', [studentId]);
  const total = records.length;
  const present = records.filter(r => r.status === 'present').length;
  res.json({ records, stats: { total, present, absent: total - present, percentage: total ? Math.round((present / total) * 100) : 0 } });
});

router.get('/attendance/class', auth, roleCheck('teacher'), async (req, res) => {
  const { date, class: cls } = req.query;
  const records = await all('SELECT a.*, u.full_name as student_name FROM attendance a JOIN users u ON a.student_id=u.id WHERE a.date=? AND a.class=? AND a.teacher_id=?',
    [date, cls, req.user.id]);
  res.json(records);
});

// ─── EXAM RESULTS ───────────────────────────────────────────────────────────
router.post('/results', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const { studentId, examName, subject, class: cls, marksObtained, maxMarks, grade, remarks, examDate, published } = req.body;
    const id = uuidv4();
    await run('INSERT INTO exam_results (id,student_id,teacher_id,exam_name,subject,class,marks_obtained,max_marks,grade,remarks,exam_date,published) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [id, studentId, req.user.id, examName, subject, cls, marksObtained, maxMarks || 100, grade || '', remarks || '',
       examDate ? Math.floor(new Date(examDate).getTime() / 1000) : Math.floor(Date.now() / 1000),
       published ? 1 : 0]);
    if (published) {
      await run('INSERT INTO notifications (id,user_id,title,message,type) VALUES (?,?,?,?,?)',
        [uuidv4(), studentId, '📊 Result Published', `Your ${subject} result: ${marksObtained}/${maxMarks || 100}`, 'result']);
    }
    res.status(201).json({ message: 'Result added', id });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.put('/results/:id/publish', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const result = await get('SELECT * FROM exam_results WHERE id=? AND teacher_id=?', [req.params.id, req.user.id]);
    if (!result) return res.status(404).json({ message: 'Not found' });
    await run('UPDATE exam_results SET published=1 WHERE id=?', [req.params.id]);
    await run('INSERT INTO notifications (id,user_id,title,message,type) VALUES (?,?,?,?,?)',
      [uuidv4(), result.student_id, '📊 Result Published', `Your ${result.subject} result: ${result.marks_obtained}/${result.max_marks}`, 'result']);
    res.json({ message: 'Published' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.get('/results/student', auth, async (req, res) => {
  let studentId = req.user.id;
  if (req.user.role === 'parent') {
    const child = await get('SELECT id FROM users WHERE parent_email=? AND role="student"', [req.user.email]);
    if (!child) return res.json([]);
    studentId = child.id;
  }
  const results = await all('SELECT r.*, u.full_name as teacher_name FROM exam_results r JOIN users u ON r.teacher_id=u.id WHERE r.student_id=? AND r.published=1 ORDER BY r.created_at DESC', [studentId]);
  res.json(results);
});

router.get('/results/teacher', auth, roleCheck('teacher'), async (req, res) => {
  const results = await all('SELECT r.*, u.full_name as student_name FROM exam_results r JOIN users u ON r.student_id=u.id WHERE r.teacher_id=? ORDER BY r.created_at DESC', [req.user.id]);
  res.json(results);
});

router.delete('/results/:id', auth, roleCheck('teacher'), async (req, res) => {
  await run('DELETE FROM exam_results WHERE id=? AND teacher_id=?', [req.params.id, req.user.id]);
  res.json({ message: 'Deleted' });
});

// ─── GOALS ──────────────────────────────────────────────────────────────────
router.post('/goals', auth, roleCheck('student'), async (req, res) => {
  try {
    const { title, description, targetDate } = req.body;
    const id = uuidv4();
    await run('INSERT INTO goals (id,student_id,title,description,target_date) VALUES (?,?,?,?,?)',
      [id, req.user.id, title, description || '', targetDate ? Math.floor(new Date(targetDate).getTime() / 1000) : null]);
    const goal = await get('SELECT * FROM goals WHERE id=?', [id]);
    res.status(201).json(goal);
  } catch (err) { res.status(500).json({ message: err.message }); }
});
router.get('/goals', auth, roleCheck('student'), async (req, res) => {
  res.json(await all('SELECT * FROM goals WHERE student_id=? ORDER BY created_at DESC', [req.user.id]));
});
router.put('/goals/:id', auth, roleCheck('student'), async (req, res) => {
  const { status, progress } = req.body;
  await run('UPDATE goals SET status=?,progress=? WHERE id=? AND student_id=?', [status, progress || 0, req.params.id, req.user.id]);
  res.json({ message: 'Updated' });
});
router.delete('/goals/:id', auth, roleCheck('student'), async (req, res) => {
  await run('DELETE FROM goals WHERE id=? AND student_id=?', [req.params.id, req.user.id]);
  res.json({ message: 'Deleted' });
});

// ─── ALUMNI ─────────────────────────────────────────────────────────────────
router.post('/alumni', auth, async (req, res) => {
  try {
    const { graduationYear, college, company, designation, achievements, linkedin } = req.body;
    const existing = await get('SELECT id FROM alumni WHERE user_id=?', [req.user.id]);
    if (existing) {
      await run('UPDATE alumni SET graduation_year=?,college=?,company=?,designation=?,achievements=?,linkedin=? WHERE user_id=?',
        [graduationYear, college || '', company || '', designation || '', achievements || '', linkedin || '', req.user.id]);
    } else {
      await run('INSERT INTO alumni (id,user_id,graduation_year,college,company,designation,achievements,linkedin) VALUES (?,?,?,?,?,?,?,?)',
        [uuidv4(), req.user.id, graduationYear, college || '', company || '', designation || '', achievements || '', linkedin || '']);
    }
    res.json({ message: 'Alumni profile saved' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});
router.get('/alumni', auth, async (req, res) => {
  res.json(await all('SELECT a.*, u.full_name, u.email FROM alumni a JOIN users u ON a.user_id=u.id ORDER BY a.graduation_year DESC', []));
});

// ─── ANNOUNCEMENTS ──────────────────────────────────────────────────────────
router.post('/announcements', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const { title, content, targetClass, targetRole } = req.body;
    const id = uuidv4();
    await run('INSERT INTO announcements (id,teacher_id,title,content,target_class,target_role) VALUES (?,?,?,?,?,?)',
      [id, req.user.id, title, content, targetClass || 'all', targetRole || 'all']);
    const users = targetRole && targetRole !== 'all'
      ? await all('SELECT id FROM users WHERE role=? AND id!=?', [targetRole, req.user.id])
      : await all('SELECT id FROM users WHERE id!=?', [req.user.id]);
    for (const u of users) {
      await run('INSERT INTO notifications (id,user_id,title,message,type) VALUES (?,?,?,?,?)',
        [uuidv4(), u.id, '📢 ' + title, content.substring(0, 100), 'announcement']);
    }
    res.status(201).json({ message: 'Announcement posted' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});
router.get('/announcements', auth, async (req, res) => {
  res.json(await all('SELECT a.*, u.full_name as teacher_name FROM announcements a JOIN users u ON a.teacher_id=u.id ORDER BY a.created_at DESC LIMIT 20', []));
});

// ─── DASHBOARD STATS ────────────────────────────────────────────────────────
router.get('/dashboard/teacher', auth, roleCheck('teacher'), async (req, res) => {
  const students = await get('SELECT COUNT(DISTINCT u.id) as count FROM users u WHERE u.role="student" AND u.class IN (SELECT DISTINCT class FROM assignments WHERE teacher_id=?)', [req.user.id]);
  const assignments = await get('SELECT COUNT(*) as count FROM assignments WHERE teacher_id=?', [req.user.id]);
  const quizzes = await get('SELECT COUNT(*) as count FROM quizzes WHERE teacher_id=?', [req.user.id]);
  const pending = await get('SELECT COUNT(*) as count FROM assignment_submissions s JOIN assignments a ON s.assignment_id=a.id WHERE a.teacher_id=? AND s.status="submitted"', [req.user.id]);
  const badges = await get('SELECT COUNT(*) as count FROM student_badges WHERE given_by=?', [req.user.id]);
  res.json({ students: students?.count || 0, assignments: assignments?.count || 0, quizzes: quizzes?.count || 0, pendingGrades: pending?.count || 0, badgesGiven: badges?.count || 0 });
});

router.get('/dashboard/student', auth, roleCheck('student'), async (req, res) => {
  const pending = await get('SELECT COUNT(*) as count FROM assignments a WHERE a.class=? AND NOT EXISTS (SELECT 1 FROM assignment_submissions WHERE assignment_id=a.id AND student_id=?)', [req.user.class, req.user.id]);
  const quizzes = await get('SELECT COUNT(*) as count FROM quizzes WHERE class=? AND is_active=1 AND status="published"', [req.user.class]);
  const resultsR = await get('SELECT AVG(CAST(marks_obtained AS REAL)/max_marks*100) as avg FROM exam_results WHERE student_id=? AND published=1', [req.user.id]);
  const goals = await get('SELECT COUNT(*) as count FROM goals WHERE student_id=? AND status="active"', [req.user.id]);
  const badges = await get('SELECT COUNT(*) as count FROM student_badges WHERE student_id=?', [req.user.id]);
  res.json({ pendingAssignments: pending?.count || 0, availableQuizzes: quizzes?.count || 0, avgScore: Math.round(resultsR?.avg || 0), activeGoals: goals?.count || 0, totalBadges: badges?.count || 0 });
});

router.get('/dashboard/parent', auth, roleCheck('parent'), async (req, res) => {
  const child = await get('SELECT * FROM users WHERE parent_email=? AND role="student"', [req.user.email]);
  if (!child) return res.json({ child: null });
  const att = await get('SELECT COUNT(*) as total, SUM(CASE WHEN status="present" THEN 1 ELSE 0 END) as present FROM attendance WHERE student_id=?', [child.id]);
  const results = await get('SELECT AVG(CAST(marks_obtained AS REAL)/max_marks*100) as avg FROM exam_results WHERE student_id=? AND published=1', [child.id]);
  const badges = await get('SELECT COUNT(*) as count FROM student_badges WHERE student_id=?', [child.id]);
  res.json({ child: { ...child, fullName: child.full_name }, attendancePercentage: att?.total ? Math.round((att.present / att.total) * 100) : 0, avgScore: Math.round(results?.avg || 0), badgesEarned: badges?.count || 0 });
});

module.exports = router;
