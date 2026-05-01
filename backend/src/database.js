const { Sequelize } = require('sequelize');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../school.db');

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: DB_PATH,
  logging: false
});

// ✅ FIX: run() now correctly handles Sequelize RAW queries for INSERT/UPDATE/DELETE
const run = async (sql, params = []) => {
  const [results] = await sequelize.query(sql, {
    replacements: params,
    type: Sequelize.QueryTypes.RAW
  });
  return results;
};

// ✅ FIX: get() returns first row or null
const get = (sql, params = []) =>
  sequelize.query(sql, { replacements: params, type: Sequelize.QueryTypes.SELECT })
    .then(r => (r[0] || null));

// ✅ FIX: all() returns all rows
const all = (sql, params = []) =>
  sequelize.query(sql, { replacements: params, type: Sequelize.QueryTypes.SELECT });

async function initDB() {
  await sequelize.authenticate();

  await sequelize.query(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, salutation TEXT DEFAULT '', full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL,
    class TEXT DEFAULT '', section TEXT DEFAULT '', roll_number TEXT DEFAULT '',
    subject TEXT DEFAULT '', phone TEXT DEFAULT '', parent_email TEXT DEFAULT '',
    profile_pic TEXT DEFAULT '', is_active INTEGER DEFAULT 1,
    reset_token TEXT DEFAULT '', reset_token_expiry INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT DEFAULT '',
    subject TEXT NOT NULL, class TEXT NOT NULL, section TEXT DEFAULT '',
    teacher_id TEXT NOT NULL, due_date INTEGER, max_marks INTEGER DEFAULT 100,
    file_url TEXT DEFAULT '', created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS assignment_submissions (
    id TEXT PRIMARY KEY, assignment_id TEXT NOT NULL, student_id TEXT NOT NULL,
    content TEXT DEFAULT '', file_url TEXT DEFAULT '', marks INTEGER,
    feedback TEXT DEFAULT '', badge TEXT DEFAULT '', status TEXT DEFAULT 'submitted',
    submitted_at INTEGER DEFAULT (strftime('%s','now')), graded_at INTEGER,
    UNIQUE(assignment_id, student_id)
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS assignment_views (
    id TEXT PRIMARY KEY, assignment_id TEXT NOT NULL, student_id TEXT NOT NULL,
    viewed_at INTEGER DEFAULT (strftime('%s','now')),
    UNIQUE(assignment_id, student_id)
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS resources (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT DEFAULT '',
    subject TEXT NOT NULL, class TEXT NOT NULL, section TEXT DEFAULT '',
    chapter TEXT DEFAULT '', type TEXT DEFAULT 'pdf', url TEXT DEFAULT '',
    file_url TEXT DEFAULT '', teacher_id TEXT NOT NULL, deadline INTEGER,
    is_result INTEGER DEFAULT 0, result_data TEXT DEFAULT '',
    created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS resource_views (
    id TEXT PRIMARY KEY, resource_id TEXT NOT NULL, student_id TEXT NOT NULL,
    viewed_at INTEGER DEFAULT (strftime('%s','now')),
    UNIQUE(resource_id, student_id)
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS quizzes (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, subject TEXT NOT NULL,
    class TEXT NOT NULL, section TEXT DEFAULT '', teacher_id TEXT NOT NULL,
    timer INTEGER DEFAULT 30, max_marks INTEGER DEFAULT 20,
    difficulty TEXT DEFAULT 'medium', deadline INTEGER,
    questions TEXT DEFAULT '[]', question_pattern TEXT DEFAULT '{}',
    is_active INTEGER DEFAULT 1, status TEXT DEFAULT 'draft',
    published_at INTEGER, created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS quiz_submissions (
    id TEXT PRIMARY KEY, quiz_id TEXT NOT NULL, student_id TEXT NOT NULL,
    answers TEXT DEFAULT '[]', obtained_marks INTEGER DEFAULT 0,
    total_marks INTEGER DEFAULT 0, percentage REAL DEFAULT 0,
    time_taken INTEGER DEFAULT 0,
    submitted_at INTEGER DEFAULT (strftime('%s','now')),
    UNIQUE(quiz_id, student_id)
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS quiz_progress (
    id TEXT PRIMARY KEY, quiz_id TEXT NOT NULL, student_id TEXT NOT NULL,
    answers TEXT DEFAULT '{}', current_question INTEGER DEFAULT 0,
    time_remaining INTEGER DEFAULT 0,
    started_at INTEGER DEFAULT (strftime('%s','now')),
    last_saved INTEGER DEFAULT (strftime('%s','now')),
    UNIQUE(quiz_id, student_id)
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS quiz_views (
    id TEXT PRIMARY KEY, quiz_id TEXT NOT NULL, student_id TEXT NOT NULL,
    viewed_at INTEGER DEFAULT (strftime('%s','now')),
    UNIQUE(quiz_id, student_id)
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS student_badges (
    id TEXT PRIMARY KEY, student_id TEXT NOT NULL, given_by TEXT NOT NULL,
    badge_name TEXT NOT NULL, badge_icon TEXT DEFAULT '🏆',
    badge_color TEXT DEFAULT '#f59e0b', reason TEXT DEFAULT '',
    reference_type TEXT DEFAULT '', reference_id TEXT DEFAULT '',
    given_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS exam_results (
    id TEXT PRIMARY KEY, student_id TEXT NOT NULL, teacher_id TEXT NOT NULL,
    exam_name TEXT NOT NULL, subject TEXT NOT NULL, class TEXT NOT NULL,
    marks_obtained INTEGER DEFAULT 0, max_marks INTEGER DEFAULT 100,
    grade TEXT DEFAULT '', remarks TEXT DEFAULT '',
    exam_date INTEGER DEFAULT (strftime('%s','now')),
    published INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY, sender_id TEXT NOT NULL, receiver_id TEXT NOT NULL,
    content TEXT NOT NULL, is_read INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL,
    message TEXT NOT NULL, type TEXT DEFAULT 'info', is_read INTEGER DEFAULT 0,
    link TEXT DEFAULT '', created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS goals (
    id TEXT PRIMARY KEY, student_id TEXT NOT NULL, title TEXT NOT NULL,
    description TEXT DEFAULT '', target_date INTEGER,
    status TEXT DEFAULT 'active', progress INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS alumni (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, graduation_year INTEGER,
    college TEXT DEFAULT '', company TEXT DEFAULT '', designation TEXT DEFAULT '',
    achievements TEXT DEFAULT '', linkedin TEXT DEFAULT '',
    created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS attendance (
    id TEXT PRIMARY KEY, student_id TEXT NOT NULL, teacher_id TEXT NOT NULL,
    date TEXT NOT NULL, status TEXT DEFAULT 'present', subject TEXT DEFAULT '',
    class TEXT DEFAULT '', created_at INTEGER DEFAULT (strftime('%s','now')),
    UNIQUE(student_id, date, subject)
  )`);

  await sequelize.query(`CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY, teacher_id TEXT NOT NULL, title TEXT NOT NULL,
    content TEXT NOT NULL, target_class TEXT DEFAULT 'all',
    target_role TEXT DEFAULT 'all', created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);

  const safeAlter = async (table, col, def) => {
    try { await sequelize.query(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`); } catch {}
  };
  await safeAlter('users', 'roll_number', 'TEXT DEFAULT ""');
  await safeAlter('assignment_submissions', 'badge', 'TEXT DEFAULT ""');
  await safeAlter('resources', 'deadline', 'INTEGER');
  await safeAlter('resources', 'is_result', 'INTEGER DEFAULT 0');
  await safeAlter('resources', 'result_data', 'TEXT DEFAULT ""');
  await safeAlter('resources', 'section', 'TEXT DEFAULT ""');
  await safeAlter('quizzes', 'question_pattern', 'TEXT DEFAULT "{}"');
  await safeAlter('quizzes', 'status', 'TEXT DEFAULT "draft"');
  await safeAlter('quizzes', 'published_at', 'INTEGER');
  await safeAlter('quizzes', 'max_marks', 'INTEGER DEFAULT 20');
  await safeAlter('exam_results', 'published', 'INTEGER DEFAULT 0');
  await safeAlter('notifications', 'link', 'TEXT DEFAULT ""');
  await safeAlter('quiz_submissions', 'UNIQUE(quiz_id, student_id)', '').catch(() => {});

  console.log('✅ SQLite database initialized successfully');
  console.log('📁 Database file: ' + DB_PATH);
}

module.exports = { sequelize, initDB, run, get, all, uuidv4 };