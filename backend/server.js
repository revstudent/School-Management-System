require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const { initDB } = require('./src/database');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_URL || 'http://localhost:3000', methods: ['GET', 'POST'] }
});

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/assignments', require('./src/routes/assignments'));
app.use('/api/resources', require('./src/routes/resources'));
app.use('/api/quiz', require('./src/routes/quiz'));
app.use('/api/messages', require('./src/routes/messages'));
app.use('/api/users', require('./src/routes/users'));
app.use('/api', require('./src/routes/misc'));
app.use('/api/alumni', require('./src/routes/Alumni'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', database: 'SQLite', message: 'Server is running!' });
});

const onlineUsers = new Map();
io.on('connection', (socket) => {
  socket.on('join', (userId) => { onlineUsers.set(userId, socket.id); socket.join(userId); });
  socket.on('send_message', ({ to, message }) => { io.to(to).emit('new_message', message); });
  socket.on('disconnect', () => {
    for (const [userId, sid] of onlineUsers.entries()) {
      if (sid === socket.id) { onlineUsers.delete(userId); break; }
    }
  });
});

const PORT = process.env.PORT || 5000;

// Initialize DB first, then start server
initDB().then(() => {
  server.listen(PORT, () => {
    console.log('');
    console.log('  ================================');
    console.log('   School Management System');
    console.log('  ================================');
    console.log('  Server running on port ' + PORT);
    console.log('  Database: SQLite (school.db)');
    console.log('  API: http://localhost:' + PORT + '/api/health');
    console.log('  ================================');
    console.log('');
  });
}).catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

// Note: Gemma/Ollama integration is in /api/quiz routes
// Start Ollama with: ollama serve && ollama pull gemma3
