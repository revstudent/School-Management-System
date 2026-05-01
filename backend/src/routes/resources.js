const express = require('express');
const router = express.Router();
const multer = require('multer');
const { run, get, all, uuidv4 } = require('../database');
const { auth, roleCheck } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: './uploads/',
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

// Teacher: post resource / result
router.post('/', auth, roleCheck('teacher'), upload.single('file'), async (req, res) => {
  try {
    const { title, description, subject, class: cls, section, chapter, type, url, deadline, is_result, result_data } = req.body;
    if (!title || !subject || !cls) return res.status(400).json({ message: 'Title, subject, class required' });

    const id = uuidv4();
    await run(`INSERT INTO resources (id,title,description,subject,class,section,chapter,type,url,file_url,teacher_id,deadline,is_result,result_data)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, title, description || '', subject, cls, section || '', chapter || '',
       type || 'pdf', url || '', req.file ? '/uploads/' + req.file.filename : '',
       req.user.id,
       deadline ? Math.floor(new Date(deadline).getTime() / 1000) : null,
       is_result ? 1 : 0, result_data || '']);

    const students = await all('SELECT id FROM users WHERE role="student" AND class=?', [cls]);
    const notifTitle = is_result ? '📊 Results Published' : '📚 New Resource';
    const notifMsg = is_result ? `Results for "${title}" have been published` : `New ${type || 'resource'}: "${title}"`;
    for (const s of students) {
      await run('INSERT INTO notifications (id,user_id,title,message,type,link) VALUES (?,?,?,?,?,?)',
        [uuidv4(), s.id, notifTitle, notifMsg, is_result ? 'result' : 'resource', '/student/resources']);
    }

    const resource = await get('SELECT r.*, u.full_name as teacher_name FROM resources r JOIN users u ON r.teacher_id=u.id WHERE r.id=?', [id]);
    res.status(201).json(resource);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Teacher: update resource
router.put('/:id', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const { title, description, deadline, type, url } = req.body;
    const r = await get('SELECT * FROM resources WHERE id=? AND teacher_id=?', [req.params.id, req.user.id]);
    if (!r) return res.status(404).json({ message: 'Not found' });
    await run('UPDATE resources SET title=?,description=?,deadline=?,type=?,url=? WHERE id=?',
      [title || r.title, description || r.description,
       deadline ? Math.floor(new Date(deadline).getTime() / 1000) : r.deadline,
       type || r.type, url || r.url, req.params.id]);
    const updated = await get('SELECT r.*, u.full_name as teacher_name FROM resources r JOIN users u ON r.teacher_id=u.id WHERE r.id=?', [req.params.id]);
    res.json(updated);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Get resources (role-aware) with view tracking stats
router.get('/', auth, async (req, res) => {
  try {
    let resources;
    if (req.user.role === 'teacher') {
      resources = await all(`
        SELECT r.*, u.full_name as teacher_name,
          (SELECT COUNT(*) FROM resource_views WHERE resource_id=r.id) as total_views,
          (SELECT COUNT(DISTINCT u2.id) FROM users u2 WHERE u2.role="student" AND u2.class=r.class) as total_students
        FROM resources r JOIN users u ON r.teacher_id=u.id
        WHERE r.teacher_id=? ORDER BY r.created_at DESC`, [req.user.id]);
    } else if (req.user.role === 'student') {
      resources = await all(`
        SELECT r.*, u.full_name as teacher_name
        FROM resources r JOIN users u ON r.teacher_id=u.id
        WHERE r.class=? ORDER BY r.created_at DESC`, [req.user.class]);

      // Track views
      for (const r of resources) {
        try {
          await run('INSERT OR IGNORE INTO resource_views (id,resource_id,student_id) VALUES (?,?,?)',
            [uuidv4(), r.id, req.user.id]);
        } catch {}
      }
    } else {
      const child = await get('SELECT * FROM users WHERE parent_email=? AND role="student"', [req.user.email]);
      resources = child ? await all(`SELECT r.*, u.full_name as teacher_name FROM resources r JOIN users u ON r.teacher_id=u.id WHERE r.class=? ORDER BY r.created_at DESC`, [child.class]) : [];
    }

    res.json(resources);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Get view details for a resource (teacher only)
router.get('/:id/views', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const resource = await get('SELECT * FROM resources WHERE id=? AND teacher_id=?', [req.params.id, req.user.id]);
    if (!resource) return res.status(404).json({ message: 'Not found' });

    const viewers = await all(`SELECT rv.*, u.full_name as student_name, u.class, u.section
      FROM resource_views rv JOIN users u ON rv.student_id=u.id
      WHERE rv.resource_id=?`, [req.params.id]);

    const totalStudents = await get('SELECT COUNT(*) as cnt FROM users WHERE role="student" AND class=?', [resource.class]);

    res.json({ viewers, totalStudents: totalStudents?.cnt || 0, pendingCount: (totalStudents?.cnt || 0) - viewers.length });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Delete
router.delete('/:id', auth, roleCheck('teacher'), async (req, res) => {
  try {
    await run('DELETE FROM resource_views WHERE resource_id=?', [req.params.id]);
    await run('DELETE FROM resources WHERE id=? AND teacher_id=?', [req.params.id, req.user.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
