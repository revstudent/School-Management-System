const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { run, get, all, uuidv4 } = require('../database');
const { auth } = require('../middleware/auth');

router.post('/register', async (req, res) => {
  try {
    const { salutation, fullName, email, password, role, class: cls, section, subject, phone, parentEmail } = req.body;
    if (!fullName || !email || !password || !role) return res.status(400).json({ message: 'Name, email, password and role are required' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
    const existing = await get('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (existing) return res.status(400).json({ message: 'Email already registered. Please login.' });
    const hashed = await bcrypt.hash(password, 10);
    const id = uuidv4();
    await run('INSERT INTO users (id, salutation, full_name, email, password, role, class, section, subject, phone, parent_email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, salutation || '', fullName, email.toLowerCase(), hashed, role, cls || '', section || '', subject || '', phone || '', parentEmail || '']);
    const user = await get('SELECT id, full_name, email, role, class, section, subject, salutation, phone FROM users WHERE id = ?', [id]);
    const token = jwt.sign({ id, role }, process.env.JWT_SECRET || 'schoolms_secret', { expiresIn: '7d' });
    res.status(201).json({ token, user: { ...user, fullName: user.full_name } });
  } catch (err) { console.error(err); res.status(500).json({ message: 'Server error: ' + err.message }); }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password required' });
    const user = await get('SELECT * FROM users WHERE email = ?', [email.toLowerCase()]);
    if (!user) return res.status(400).json({ message: 'No account found with this email' });
    if (role && user.role !== role) return res.status(400).json({ message: `This account is registered as ${user.role}, not ${role}` });
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ message: 'Incorrect password' });
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'schoolms_secret', { expiresIn: '7d' });
    const { password: _, ...safeUser } = user;
    res.json({ token, user: { ...safeUser, fullName: user.full_name } });
  } catch (err) { console.error(err); res.status(500).json({ message: 'Server error: ' + err.message }); }
});

router.get('/me', auth, async (req, res) => {
  const { password: _, ...user } = req.user;
  res.json({ ...user, fullName: user.full_name });
});

router.put('/profile', auth, async (req, res) => {
  try {
    const { fullName, phone, subject, class: cls, section } = req.body;
    await run('UPDATE users SET full_name=?, phone=?, subject=?, class=?, section=? WHERE id=?',
      [fullName || req.user.full_name, phone || '', subject || '', cls || '', section || '', req.user.id]);
    const user = await get('SELECT id, full_name, email, role, class, section, subject, phone FROM users WHERE id=?', [req.user.id]);
    res.json({ user: { ...user, fullName: user.full_name } });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.put('/password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
    const user = await get('SELECT * FROM users WHERE id=?', [req.user.id]);
    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) return res.status(400).json({ message: 'Current password is incorrect' });
    const hashed = await bcrypt.hash(newPassword, 10);
    await run('UPDATE users SET password=? WHERE id=?', [hashed, req.user.id]);
    res.json({ message: 'Password changed successfully' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    const user = await get('SELECT * FROM users WHERE email = ?', [email?.toLowerCase()]);
    if (!user) return res.status(404).json({ message: 'No account with this email' });
    const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const expiry = Date.now() + 3600000;
    await run('UPDATE users SET reset_token=?, reset_token_expiry=? WHERE id=?', [token, expiry, user.id]);
    res.json({ message: 'Reset token generated', token });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    const user = await get('SELECT * FROM users WHERE reset_token = ?', [token]);
    if (!user || user.reset_token_expiry < Date.now()) return res.status(400).json({ message: 'Invalid or expired reset token' });
    const hashed = await bcrypt.hash(newPassword, 10);
    await run("UPDATE users SET password=?, reset_token='', reset_token_expiry=0 WHERE id=?", [hashed, user.id]);
    res.json({ message: 'Password reset successfully' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
