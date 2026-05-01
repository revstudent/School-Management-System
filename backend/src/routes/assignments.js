const express = require('express');
const router = express.Router();
const multer = require('multer');
const { run, get, all, uuidv4 } = require('../database');
const { auth, roleCheck } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: './uploads/',
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

// Teacher: create assignment
router.post('/', auth, roleCheck('teacher'), upload.single('file'), async (req, res) => {
  try {
    const { title, description, subject, class: cls, section, dueDate, maxMarks } = req.body;
    if (!title || !subject || !cls) return res.status(400).json({ message: 'Title, subject and class required' });
    const id = uuidv4();
    await run(`INSERT INTO assignments (id,title,description,subject,class,section,teacher_id,due_date,max_marks,file_url)
      VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [id, title, description || '', subject, cls, section || '', req.user.id,
       dueDate ? Math.floor(new Date(dueDate).getTime() / 1000) : null,
       maxMarks || 100, req.file ? '/uploads/' + req.file.filename : '']);

    const students = await all('SELECT id FROM users WHERE role="student" AND class=? AND (section=? OR section="" OR ?="")',
      [cls, section || '', section || '']);
    for (const s of students) {
      await run('INSERT INTO notifications (id,user_id,title,message,type,link) VALUES (?,?,?,?,?,?)',
        [uuidv4(), s.id, '📝 New Assignment', `New assignment: "${title}" in ${subject}`, 'assignment', '/student/assignments']);
    }

    const assignment = await get('SELECT a.*, u.full_name as teacher_name FROM assignments a JOIN users u ON a.teacher_id=u.id WHERE a.id=?', [id]);
    res.status(201).json(assignment);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Teacher: update assignment
router.put('/:id', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const { title, description, dueDate, maxMarks } = req.body;
    const a = await get('SELECT * FROM assignments WHERE id=? AND teacher_id=?', [req.params.id, req.user.id]);
    if (!a) return res.status(404).json({ message: 'Not found' });
    await run('UPDATE assignments SET title=?,description=?,due_date=?,max_marks=? WHERE id=?',
      [title || a.title, description || a.description,
       dueDate ? Math.floor(new Date(dueDate).getTime() / 1000) : a.due_date,
       maxMarks || a.max_marks, req.params.id]);
    const updated = await get('SELECT a.*, u.full_name as teacher_name FROM assignments a JOIN users u ON a.teacher_id=u.id WHERE a.id=?', [req.params.id]);
    res.json(updated);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Teacher: get my assignments with view/submission stats
router.get('/teacher', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const assignments = await all(`
      SELECT a.*, u.full_name as teacher_name,
        (SELECT COUNT(*) FROM assignment_submissions WHERE assignment_id=a.id) as total_submissions,
        (SELECT COUNT(*) FROM assignment_views WHERE assignment_id=a.id) as total_views,
        (SELECT COUNT(DISTINCT u2.id) FROM users u2 WHERE u2.role="student" AND u2.class=a.class) as total_students
      FROM assignments a JOIN users u ON a.teacher_id=u.id
      WHERE a.teacher_id=? ORDER BY a.created_at DESC`, [req.user.id]);
    res.json(assignments);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Student: get assignments for my class
router.get('/student', auth, roleCheck('student'), async (req, res) => {
  try {
    const assignments = await all(`
      SELECT a.*, u.full_name as teacher_name,
        (SELECT COUNT(*) FROM assignment_submissions WHERE assignment_id=a.id AND student_id=?) as submitted,
        (SELECT marks FROM assignment_submissions WHERE assignment_id=a.id AND student_id=? LIMIT 1) as my_marks,
        (SELECT badge FROM assignment_submissions WHERE assignment_id=a.id AND student_id=? LIMIT 1) as my_badge
      FROM assignments a JOIN users u ON a.teacher_id=u.id
      WHERE a.class=? AND (a.section=? OR a.section='' OR ?='')
      ORDER BY a.created_at DESC`,
      [req.user.id, req.user.id, req.user.id, req.user.class, req.user.section || '', req.user.section || '']);

    // Track views
    for (const a of assignments) {
      try {
        await run('INSERT OR IGNORE INTO assignment_views (id,assignment_id,student_id) VALUES (?,?,?)',
          [uuidv4(), a.id, req.user.id]);
      } catch {}
    }

    res.json(assignments);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Parent: get child's assignments
router.get('/parent', auth, roleCheck('parent'), async (req, res) => {
  try {
    const child = await get('SELECT * FROM users WHERE parent_email=? AND role="student"', [req.user.email]);
    if (!child) return res.json([]);
    const assignments = await all(`
      SELECT a.*, u.full_name as teacher_name,
        (SELECT COUNT(*) FROM assignment_submissions WHERE assignment_id=a.id AND student_id=?) as submitted
      FROM assignments a JOIN users u ON a.teacher_id=u.id
      WHERE a.class=? ORDER BY a.created_at DESC`, [child.id, child.class]);
    res.json(assignments);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Student: submit assignment (with file/scan upload)
router.post('/:id/submit', auth, roleCheck('student'), upload.single('file'), async (req, res) => {
  try {
    const { content } = req.body;
    const assignment = await get('SELECT * FROM assignments WHERE id=?', [req.params.id]);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });

    const existing = await get('SELECT id FROM assignment_submissions WHERE assignment_id=? AND student_id=?', [req.params.id, req.user.id]);
    if (existing) {
      await run('UPDATE assignment_submissions SET content=?,file_url=?,submitted_at=strftime(\'%s\',\'now\'),status=? WHERE id=?',
        [content || '', req.file ? '/uploads/' + req.file.filename : existing.file_url, 'submitted', existing.id]);
      return res.json({ message: 'Submission updated' });
    }

    const subId = uuidv4();
    await run('INSERT INTO assignment_submissions (id,assignment_id,student_id,content,file_url) VALUES (?,?,?,?,?)',
      [subId, req.params.id, req.user.id, content || '', req.file ? '/uploads/' + req.file.filename : '']);

    // Notify teacher
    await run('INSERT INTO notifications (id,user_id,title,message,type) VALUES (?,?,?,?,?)',
      [uuidv4(), assignment.teacher_id, '📬 Assignment Submitted', `${req.user.full_name} submitted "${assignment.title}"`, 'assignment']);

    res.status(201).json({ message: 'Submitted successfully' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Teacher: get submissions for an assignment with view stats
router.get('/:id/submissions', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const assignment = await get('SELECT * FROM assignments WHERE id=?', [req.params.id]);
    if (!assignment) return res.status(404).json({ message: 'Not found' });

    const submissions = await all(`
      SELECT s.*, u.full_name as student_name, u.class, u.section, u.roll_number
      FROM assignment_submissions s JOIN users u ON s.student_id=u.id
      WHERE s.assignment_id=? ORDER BY s.submitted_at DESC`, [req.params.id]);

    const viewers = await all(`SELECT av.*, u.full_name as student_name
      FROM assignment_views av JOIN users u ON av.student_id=u.id
      WHERE av.assignment_id=?`, [req.params.id]);

    const totalStudents = await get('SELECT COUNT(*) as cnt FROM users WHERE role="student" AND class=?', [assignment.class]);

    res.json({ submissions, viewers, totalStudents: totalStudents?.cnt || 0, assignment });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Teacher: grade submission + optional badge
router.put('/submissions/:subId/grade', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const { marks, feedback, badge } = req.body;
    const sub = await get('SELECT s.*, a.title, a.teacher_id FROM assignment_submissions s JOIN assignments a ON s.assignment_id=a.id WHERE s.id=?', [req.params.subId]);
    if (!sub) return res.status(404).json({ message: 'Submission not found' });
    if (sub.teacher_id !== req.user.id) return res.status(403).json({ message: 'Forbidden' });

    await run('UPDATE assignment_submissions SET marks=?,feedback=?,badge=?,status="graded",graded_at=strftime(\'%s\',\'now\') WHERE id=?',
      [marks, feedback || '', badge || '', req.params.subId]);

    // Notify student
    await run('INSERT INTO notifications (id,user_id,title,message,type) VALUES (?,?,?,?,?)',
      [uuidv4(), sub.student_id, '✅ Assignment Graded', `"${sub.title}" graded: ${marks} marks${badge ? ' 🏆 ' + badge : ''}`, 'grade']);

    // If badge provided, save to student_badges
    if (badge) {
      await run('INSERT INTO student_badges (id,student_id,given_by,badge_name,badge_icon,reason,reference_type,reference_id) VALUES (?,?,?,?,?,?,?,?)',
        [uuidv4(), sub.student_id, req.user.id, badge, '🏆', `Excellent work in "${sub.title}"`, 'assignment', sub.assignment_id]);
    }

    res.json({ message: 'Graded successfully' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Teacher: delete
router.delete('/:id', auth, roleCheck('teacher'), async (req, res) => {
  try {
    await run('DELETE FROM assignment_submissions WHERE assignment_id=?', [req.params.id]);
    await run('DELETE FROM assignment_views WHERE assignment_id=?', [req.params.id]);
    await run('DELETE FROM assignments WHERE id=? AND teacher_id=?', [req.params.id, req.user.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
