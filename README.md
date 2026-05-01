# 🏫 School Management System
## With Gemma3 / Ollama AI Integration for Quiz Generation

---

## 📋 STEP-BY-STEP SETUP GUIDE

---

### STEP 1: Install Prerequisites

**Node.js (v18+)**
- Download from: https://nodejs.org
- Verify: `node --version`

**Ollama** (for Gemma AI quiz generation)
- Download from: https://ollama.com/download
- Install and run it

---

### STEP 2: Install Gemma3 Model

Open a terminal and run:
```bash
ollama pull gemma3
```
Wait for the download (~5GB). Then keep Ollama running.

---

### STEP 3: Install Backend Dependencies

```bash
cd school-sqlite/backend
npm install
```

---

### STEP 4: Install Frontend Dependencies

```bash
cd school-sqlite/frontend
npm install
```

---

### STEP 5: Start the Backend Server

```bash
cd school-sqlite/backend
npm run dev
```
You should see:
```
✅ Server  : http://localhost:5000
✅ Database: SQLite (school.db)
```

---

### STEP 6: Start the Frontend

Open a **new terminal** and run:
```bash
cd school-sqlite/frontend
npm start
```
Browser opens at: **http://localhost:3000**

---

### STEP 7: Login

| Role    | Email               | Password |
|---------|---------------------|----------|
| Teacher | tomhanks@gmail.com  | tom@123  |

Or register a new account at /register.

---

## 🧠 USING GEMMA / OLLAMA FOR QUIZ GENERATION

1. Make sure Ollama is running (Step 2 above)
2. Login as a Teacher → Go to **Quiz** page
3. You'll see a green **"Gemma AI: Ready"** badge at the top
4. Click **"+ Create Quiz"**
5. Follow the 7-step wizard:
   - **Step 1**: Title, Class, Subject
   - **Step 2**: Upload a textbook (PDF/DOCX/TXT) — Gemma reads it
   - **Step 3**: Select topics Gemma found in the textbook
   - **Step 4**: Configure difficulty, marks, question types (MCQ, Fill-up, Match, True/False)
   - **Step 5**: Gemma generates questions automatically ✨
   - **Step 6**: Review/edit the AI-generated questions
   - **Step 7**: Publish to students

> **Without Ollama**: The system falls back to template-based question generation automatically. The badge shows **"Gemma AI: Offline"** in red.

---

## 🚀 FEATURES

### Teacher
- 📝 Create/Grade Assignments (with file uploads)
- 🧠 AI Quiz Creation with Gemma3
- 📚 Share Resources & Publish Results
- 👨‍🎓 Manage Students
- ✅ Mark Attendance
- 📊 Add/Publish Exam Results
- 🏆 Award Badges to Students
- 📢 Post Announcements
- 💬 Real-time Messaging

### Student
- 📝 View & Submit Assignments (upload scanned docs)
- 🧠 Take Quizzes (with crash recovery)
- 📚 Access Resources
- 📊 View Published Results
- 🏆 See My Badges
- 🎯 Set/Track Goals
- 💬 Message Teachers

### Parent
- 📈 View child's progress
- 📊 See attendance & results
- 💬 Message Teachers

---

## 📁 PROJECT STRUCTURE

```
school-sqlite/
├── backend/
│   ├── server.js              # Express + Socket.io entry point
│   ├── school.db              # SQLite database (auto-created)
│   ├── uploads/               # Uploaded files
│   └── src/
│       ├── database.js        # All table schemas
│       ├── middleware/auth.js # JWT auth middleware
│       └── routes/
│           ├── auth.js        # Login, register, profile
│           ├── quiz.js        # 🧠 Gemma/Ollama integration here!
│           ├── assignments.js # Assignment CRUD
│           ├── resources.js   # Resources CRUD
│           ├── messages.js    # Messaging
│           ├── users.js       # User management
│           └── misc.js        # Badges, attendance, results, goals
└── frontend/
    ├── src/
    │   ├── App.js             # Router
    │   ├── context/AuthContext.js
    │   ├── components/Layout.js
    │   ├── utils/api.js       # Axios client
    │   ├── pages/
    │   │   ├── teacher/       # Dashboard, Quiz, Assignments, Resources...
    │   │   ├── student/       # Dashboard, Quiz, Assignments, Badges...
    │   │   ├── parent/        # Dashboard
    │   │   ├── Messages.js
    │   │   └── Announcements.js
    │   └── styles/
    │       ├── global.css
    │       └── quiz.css
    └── public/index.html
```

---

## ⚙️ CONFIGURATION

**Backend** (`backend/.env`):
```
PORT=5000
JWT_SECRET=schoolms_super_secret_key_2024
CLIENT_URL=http://localhost:3000
DB_PATH=./school.db
```

**Frontend** (`frontend/.env`):
```
REACT_APP_API_URL=http://localhost:5000/api
```

---

## 🔧 OLLAMA API DETAILS

The Gemma integration is in `backend/src/routes/quiz.js`:

- **Endpoint used**: `http://localhost:11434/api/generate`
- **Model**: `gemma3`
- **Textbook parsing**: Sends book content → Gemma extracts chapters/topics
- **Question generation**: Sends topics + pattern → Gemma outputs JSON questions
- **Timeout**: 3 minutes per request
- **Fallback**: Template questions if Ollama offline

---

## 🐛 TROUBLESHOOTING

| Issue | Fix |
|-------|-----|
| "Gemma AI: Offline" | Run `ollama serve` in terminal |
| No gemma model | Run `ollama pull gemma3` |
| Port 5000 in use | Change PORT in backend/.env |
| Port 3000 in use | React will ask for alternate port |
| DB errors | Delete school.db and restart backend |
| CORS errors | Check CLIENT_URL in backend/.env |

---

## 📞 DEMO CREDENTIALS

**Teacher**: tomhanks@gmail.com / tom@123

Register students/parents at `/register`
