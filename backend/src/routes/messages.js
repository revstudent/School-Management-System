const express = require('express');
const router = express.Router();
const { run, get, all, uuidv4 } = require('../database');
const { auth } = require('../middleware/auth');

// Send message
router.post('/', auth, async (req, res) => {
  try {
    const { receiverId, content } = req.body;
    if (!receiverId || !content) return res.status(400).json({ message: 'Receiver and content required' });
    const id = uuidv4();
    await run('INSERT INTO messages (id,sender_id,receiver_id,content) VALUES (?,?,?,?)',
      [id, req.user.id, receiverId, content]);
    // Notify receiver
    await run('INSERT INTO notifications (id,user_id,title,message,type,link) VALUES (?,?,?,?,?,?)',
      [uuidv4(), receiverId, `💬 Message from ${req.user.full_name}`, content.substring(0, 80), 'message', '/messages']);
    const msg = await get('SELECT m.*, u.full_name as sender_name FROM messages m JOIN users u ON m.sender_id=u.id WHERE m.id=?', [id]);
    res.status(201).json(msg);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Get conversation
router.get('/conversation/:userId', auth, async (req, res) => {
  const messages = await all(`
    SELECT m.*, u.full_name as sender_name FROM messages m
    JOIN users u ON m.sender_id=u.id
    WHERE (m.sender_id=? AND m.receiver_id=?) OR (m.sender_id=? AND m.receiver_id=?)
    ORDER BY m.created_at ASC`,
    [req.user.id, req.params.userId, req.params.userId, req.user.id]);
  await run('UPDATE messages SET is_read=1 WHERE receiver_id=? AND sender_id=?', [req.user.id, req.params.userId]);
  res.json(messages);
});

// Get all conversations (list of people I've chatted with)
router.get('/contacts', auth, async (req, res) => {
  const contacts = await all(`
    SELECT DISTINCT u.id, u.full_name, u.role, u.class, u.section, u.subject,
      (SELECT COUNT(*) FROM messages WHERE receiver_id=? AND sender_id=u.id AND is_read=0) as unread
    FROM users u
    WHERE u.id != ? AND u.id IN (
      SELECT CASE WHEN sender_id=? THEN receiver_id ELSE sender_id END FROM messages
      WHERE sender_id=? OR receiver_id=?
    )`, [req.user.id, req.user.id, req.user.id, req.user.id, req.user.id]);
  res.json(contacts);
});

// Get unread count
router.get('/unread', auth, async (req, res) => {
  const result = await get('SELECT COUNT(*) as count FROM messages WHERE receiver_id=? AND is_read=0', [req.user.id]);
  res.json({ count: result?.count || 0 });
});

module.exports = router;
