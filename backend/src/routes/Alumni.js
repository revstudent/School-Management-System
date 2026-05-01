// src/routes/alumni.js

const express = require('express');
const router  = express.Router();
const { run, get, all } = require('../database');
const { auth } = require('../middleware/auth');

// ── safe uuid ─────────────────────────────────────────────────
let uuidv4;
try { uuidv4 = require('../database').uuidv4; } catch {}
if (!uuidv4) { try { uuidv4 = require('uuid').v4; } catch {} }
if (!uuidv4) {
  uuidv4 = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/* ============================================================
   DB INIT — drop & recreate if columns are missing
============================================================ */
async function initAlumniDB() {
  try {
    // Counter table
    await run(`
      CREATE TABLE IF NOT EXISTS alumni_id_counter (
        year    INTEGER PRIMARY KEY,
        counter INTEGER DEFAULT 0
      )
    `);

    // Check what columns the alumni table currently has
    let colNames = [];
    try {
      const cols = await all(`PRAGMA table_info(alumni)`);
      colNames = cols.map(c => c.name);
      console.log('📋 Current alumni columns:', colNames);
    } catch (e) {
      // table doesn't exist yet — that's fine
    }

    // Required columns
    const required = ['id','alumni_id','student_id','name','class','section',
                      'college_name','email','phone','batch_year','created_at','updated_at'];
    const missing = required.filter(c => !colNames.includes(c));

    if (missing.length > 0 && colNames.length > 0) {
      // Table exists but is missing columns — drop and recreate
      console.log('⚠️  Missing columns:', missing, '— rebuilding alumni table...');
      await run(`DROP TABLE IF EXISTS alumni`);
      console.log('🗑  Old alumni table dropped');
    }

    // Create fresh (runs whether table was dropped or never existed)
    await run(`
      CREATE TABLE IF NOT EXISTS alumni (
        id           TEXT PRIMARY KEY,
        alumni_id    TEXT DEFAULT '',
        student_id   TEXT,
        name         TEXT DEFAULT '',
        class        TEXT DEFAULT '12',
        section      TEXT DEFAULT '',
        college_name TEXT DEFAULT '',
        email        TEXT DEFAULT '',
        phone        TEXT,
        batch_year   INTEGER DEFAULT 2024,
        created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('✅ Alumni DB ready');
  } catch (e) {
    console.error('Alumni DB init error:', e.message);
  }
}
initAlumniDB();

/* ============================================================
   HELPER — sequential Alumni ID
============================================================ */
async function generateAlumniId(year) {
  try {
    await run(
      `INSERT INTO alumni_id_counter (year, counter) VALUES (?, 1)
       ON CONFLICT(year) DO UPDATE SET counter = counter + 1`,
      [year]
    );
    const row = await get(`SELECT counter FROM alumni_id_counter WHERE year = ?`, [year]);
    const seq = String(row ? row.counter : Math.floor(Math.random() * 9000) + 1000).padStart(4, '0');
    return `ALM-${year}-${seq}`;
  } catch (e) {
    return `ALM-${year}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
  }
}

/* ============================================================
   POST /api/alumni/register
============================================================ */
router.post('/register', auth, async (req, res) => {
  try {
    const user = req.user;

    if (user.role !== 'student') {
      return res.status(403).json({ message: 'Only students can register as alumni.' });
    }
    if (String(user.class) !== '12') {
      return res.status(403).json({ message: 'Only Class-12 students can create an Alumni profile.' });
    }

    const existing = await get(`SELECT id, alumni_id FROM alumni WHERE student_id = ?`, [user.id]);
    if (existing) {
      return res.status(400).json({
        message: 'You have already registered as an alumni.',
        alumni_id: existing.alumni_id
      });
    }

    const { college_name, email, phone } = req.body;

    if (!college_name || !String(college_name).trim())
      return res.status(400).json({ message: 'College / University name is required.' });
    if (!email || !String(email).trim())
      return res.status(400).json({ message: 'Email is required.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim()))
      return res.status(400).json({ message: 'Please enter a valid email address.' });

    const batchYear   = new Date().getFullYear();
    const alumniId    = await generateAlumniId(batchYear);
    const recordId    = uuidv4();
    const studentName = user.full_name || user.fullName || user.name || 'Unknown';
    const section     = user.section   || '';

    await run(
      `INSERT INTO alumni
         (id, alumni_id, student_id, name, class, section,
          college_name, email, phone, batch_year)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        recordId, alumniId, user.id, studentName,
        '12', section,
        String(college_name).trim(),
        String(email).trim(),
        phone ? String(phone).trim() : null,
        batchYear,
      ]
    );

    // notify teachers — non-fatal
    try {
      const teachers = await all(`SELECT id FROM users WHERE role = 'teacher' AND is_active = 1`);
      for (const t of teachers) {
        await run(
          `INSERT INTO notifications (id, user_id, title, message, type) VALUES (?, ?, ?, ?, ?)`,
          [
            uuidv4(), t.id,
            `🎓 New Alumni: ${studentName}`,
            `${studentName} (Class 12-${section}) joined alumni. College: ${String(college_name).trim()}`,
            'alumni',
          ]
        );
      }
    } catch (notifErr) {
      console.warn('Alumni notification skipped:', notifErr.message);
    }

    console.log(`✅ Alumni registered: ${alumniId} — ${studentName}`);
    return res.status(201).json({ success: true, alumni_id: alumniId, message: 'Alumni profile created successfully!' });

  } catch (e) {
    console.error('❌ Alumni register error:', e.message, e.stack);
    return res.status(500).json({ message: 'Server error: ' + e.message });
  }
});

/* ============================================================
   GET /api/alumni
============================================================ */
router.get('/', auth, async (req, res) => {
  try {
    const user = req.user;

    if (user.role === 'student') {
      const cls = String(user.class || '');
      if (cls !== '11' && cls !== '12') {
        return res.status(403).json({ message: 'Alumni directory is not accessible for your class.' });
      }
    }

    const { year, search } = req.query;
    const conditions = [];
    const params     = [];

    if (year && year !== 'all') { conditions.push(`batch_year = ?`); params.push(Number(year)); }
    if (search && String(search).trim()) {
      conditions.push(`(name LIKE ? OR college_name LIKE ? OR alumni_id LIKE ?)`);
      const like = `%${String(search).trim()}%`;
      params.push(like, like, like);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows  = await all(
      `SELECT id, alumni_id, name, class, section, college_name,
              email, phone, batch_year, created_at
       FROM alumni ${where} ORDER BY batch_year DESC, name ASC`,
      params
    );
    const years = await all(`SELECT DISTINCT batch_year FROM alumni ORDER BY batch_year DESC`);

    return res.json({
      alumni:     rows  || [],
      total:      (rows || []).length,
      batchYears: (years || []).map(r => r.batch_year),
    });

  } catch (e) {
    console.error('❌ Alumni list error:', e.message);
    return res.status(500).json({ message: 'Server error: ' + e.message });
  }
});

/* ============================================================
   GET /api/alumni/my-profile
============================================================ */
router.get('/my-profile', auth, async (req, res) => {
  try {
    if (req.user.role !== 'student') return res.json({ registered: false });
    const record = await get(`SELECT * FROM alumni WHERE student_id = ?`, [req.user.id]);
    if (!record) return res.json({ registered: false });
    return res.json({ registered: true, alumni: record });
  } catch (e) {
    console.error('❌ my-profile error:', e.message);
    return res.status(500).json({ message: 'Server error: ' + e.message });
  }
});

/* ============================================================
   GET /api/alumni/stats
============================================================ */
router.get('/stats', auth, async (req, res) => {
  try {
    const total    = await get(`SELECT COUNT(*) as count FROM alumni`);
    const thisYear = await get(`SELECT COUNT(*) as count FROM alumni WHERE batch_year = ?`, [new Date().getFullYear()]);
    const byYear   = await all(`SELECT batch_year, COUNT(*) as count FROM alumni GROUP BY batch_year ORDER BY batch_year DESC`);
    return res.json({
      total:    (total    || { count: 0 }).count,
      thisYear: (thisYear || { count: 0 }).count,
      byYear:   byYear || [],
    });
  } catch (e) {
    console.error('❌ Alumni stats error:', e.message);
    return res.status(500).json({ message: 'Server error: ' + e.message });
  }
});

/* ============================================================
   DELETE /api/alumni/:id
============================================================ */
router.delete('/:id', auth, async (req, res) => {
  try {
    if (req.user.role !== 'teacher' && req.user.role !== 'admin')
      return res.status(403).json({ message: 'Not authorized.' });
    const record = await get(`SELECT id FROM alumni WHERE id = ?`, [req.params.id]);
    if (!record) return res.status(404).json({ message: 'Alumni record not found.' });
    await run(`DELETE FROM alumni WHERE id = ?`, [req.params.id]);
    return res.json({ success: true, message: 'Alumni record deleted.' });
  } catch (e) {
    console.error('❌ Alumni delete error:', e.message);
    return res.status(500).json({ message: 'Server error: ' + e.message });
  }
});

/* ============================================================
   PUT /api/alumni/:id
============================================================ */
router.put('/:id', auth, async (req, res) => {
  try {
    const record = await get(`SELECT * FROM alumni WHERE id = ?`, [req.params.id]);
    if (!record) return res.status(404).json({ message: 'Alumni record not found.' });
    if (req.user.role === 'student' && record.student_id !== req.user.id)
      return res.status(403).json({ message: 'You can only edit your own alumni profile.' });

    const { college_name, email, phone } = req.body;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim()))
      return res.status(400).json({ message: 'Invalid email address.' });

    await run(
      `UPDATE alumni
       SET college_name = COALESCE(?, college_name),
           email        = COALESCE(?, email),
           phone        = COALESCE(?, phone),
           updated_at   = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        college_name ? String(college_name).trim() : null,
        email        ? String(email).trim()        : null,
        phone        ? String(phone).trim()        : null,
        req.params.id,
      ]
    );
    return res.json({ success: true, message: 'Profile updated.' });
  } catch (e) {
    console.error('❌ Alumni update error:', e.message);
    return res.status(500).json({ message: 'Server error: ' + e.message });
  }
});

module.exports = router;