const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { run, get, all, uuidv4 } = require('../database');
const { auth, roleCheck } = require('../middleware/auth');

const UPLOADS_DIR = path.join(__dirname, '../../uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const extractedTextStore = new Map();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

/* ============================================================
   OLLAMA
============================================================ */
async function getModelName() {
  try {
    const fetch = (await import('node-fetch')).default;
    const res = await fetch('http://localhost:11434/api/tags', { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = await res.json();
    const models = (data.models || []).map(m => m.name);
    console.log('🔍 Models:', models);
    const order = [
      'gemma3:12b','gemma3:9b','gemma3:4b','gemma3:2b','gemma3:1b','gemma3:latest','gemma3',
      'gemma2:27b','gemma2:9b','gemma2:2b','gemma2:latest','gemma2',
      'gemma:7b','gemma:2b','gemma:latest','gemma'
    ];
    for (const m of order) { if (models.includes(m)) return m; }
    return models.find(m => m.includes('gemma')) || (models[0] || null);
  } catch (e) { console.error('getModelName:', e.message); return null; }
}

async function callOllama(prompt, maxTokens = 300) {
  const fetch = (await import('node-fetch')).default;
  const model = await getModelName();
  if (!model) throw new Error('No Ollama model found');

  console.log(`\n🤖 ${model} | prompt=${prompt.length}chars`);

  const res = await fetch('http://localhost:11434/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      options: {
        temperature: 0.2,
        num_predict: maxTokens,  // reduced for speed
        top_p: 0.85,
        repeat_penalty: 1.1,
        num_ctx: 2048,           // smaller context window = faster
        stop: ['###', '---', 'Note:', 'Explanation:', '\n\n\n']
      }
    }),
    signal: AbortSignal.timeout(90000) // 90s per question
  });

  if (!res.ok) { const t = await res.text(); throw new Error(`Ollama ${res.status}: ${t}`); }
  const data = await res.json();
  const response = (data.response || '').trim();
  console.log(`📤 RAW RESPONSE:\n---\n${response}\n---\n`);
  return response;
}

/* ============================================================
   TEXT EXTRACTION
============================================================ */
async function extractText(filePath, ext) {
  if (ext === '.txt') return fs.readFileSync(filePath, 'utf8');
  if (ext === '.pdf') {
    for (const fn of [
      async () => { const p = require('pdf-parse'); const d = await p(fs.readFileSync(filePath)); return d.text; },
      async () => {
        const P = require('pdf2json');
        return new Promise((resolve, reject) => {
          const p = new P(null, 1);
          p.on('pdfParser_dataError', reject);
          p.on('pdfParser_dataReady', () => resolve(p.getRawTextContent()));
          p.loadPDF(filePath);
        });
      }
    ]) {
      try {
        const t = await fn();
        if (t && t.trim().length > 100) { console.log(`✅ PDF: ${t.length} chars`); return t; }
      } catch (e) { console.log('PDF method failed:', e.message); }
    }
    return null;
  }
  if (ext === '.docx') {
    const mammoth = require('mammoth');
    const r = await mammoth.extractRawText({ path: filePath });
    return r.value;
  }
  return null;
}

/* ============================================================
   CLEAN TEXT
============================================================ */
function cleanText(text, maxChars = 1500) {
  if (!text) return '';
  let t = text
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ')
    .replace(/[ \t]{3,}/g, '  ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n').map(l => l.trim())
    .filter(l => l.length > 4 && !/^[\d\s.\-|*=_]+$/.test(l))
    .join('\n').trim();

  if (t.length <= maxChars) return t;
  const chunk = Math.floor(maxChars / 3);
  return [
    t.substring(0, chunk),
    t.substring(Math.floor(t.length / 2) - chunk / 2, Math.floor(t.length / 2) + chunk / 2),
    t.substring(t.length - chunk)
  ].join('\n\n...\n\n');
}

function getRelevantContext(text, topic, maxChars = 600) {
  if (!text || text.length <= maxChars) return text || '';
  const idx = text.toLowerCase().indexOf(topic.toLowerCase());
  const start = idx === -1 ? 0 : Math.max(0, idx - Math.floor(maxChars / 2));
  return text.substring(start, start + maxChars);
}

/* ============================================================
   QUESTION GENERATORS — regex-based parsing, no JSON
============================================================ */

// ── MCQ ──────────────────────────────────────────────────────
async function generateMCQ(ctx, topic, marks) {
  const prompt = `Based on this text, write ONE exam MCQ about ${topic}:
${ctx}

Format (copy exactly):
QUESTION: [your question]
A: [correct answer]
B: [wrong answer]
C: [wrong answer]
D: [wrong answer]
ANSWER: A`;
  const raw = await callOllama(prompt, 250);
  return parseMCQ(raw, marks, topic);
}

// ✅ Shuffle options so correct answer appears at random position A/B/C/D
function shuffleOptions(opts, correctAnswer) {
  const arr = [...opts];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr; // correctAnswer text unchanged, just moves position
}

function parseMCQ(raw, marks, topic) {
  let qText = '';
  for (const rx of [/QUESTION:\s*(.+?)(?:\n|$)/i, /Q:\s*(.+?)(?:\n|$)/i, /^\d+[.)]\s*(.+?)(?:\n|$)/im]) {
    const m = raw.match(rx);
    if (m && m[1].trim().length > 5) { qText = m[1].trim(); break; }
  }
  if (!qText) { console.log('⚠ MCQ no question in:\n', raw.substring(0,300)); return null; }

  const optA = raw.match(/(?:^|\n)\s*A[):.]\s*(.+?)(?:\n|$)/i);
  const optB = raw.match(/(?:^|\n)\s*B[):.]\s*(.+?)(?:\n|$)/i);
  const optC = raw.match(/(?:^|\n)\s*C[):.]\s*(.+?)(?:\n|$)/i);
  const optD = raw.match(/(?:^|\n)\s*D[):.]\s*(.+?)(?:\n|$)/i);
  const rawOptions = [optA,optB,optC,optD].filter(Boolean).map(m => m[1].trim()).filter(o => o.length > 0);
  if (rawOptions.length < 2) { console.log('⚠ MCQ only', rawOptions.length, 'options'); return null; }

  // Gemma always puts correct at A — get it before shuffling
  const ansM = raw.match(/ANSWER:\s*([A-Da-d])/i);
  const correctIdx = ansM ? 'ABCD'.indexOf(ansM[1].toUpperCase()) : 0;
  const correctAnswer = rawOptions[Math.max(0, correctIdx)] || rawOptions[0];

  // ✅ Shuffle so correct answer appears at random position (A/B/C/D)
  const options = shuffleOptions(rawOptions, correctAnswer);
  const answer = correctAnswer; // answer text stays the same

  console.log(`✅ MCQ: "${qText.substring(0,60)}" → correct: "${answer}" at pos ${options.indexOf(answer)}`);
  return { type: 'MCQ', marks, text: qText, options, answer };
}

// ── Fill in the Blank ─────────────────────────────────────────
async function generateFillUp(ctx, topic, marks) {
  const prompt = `Based on this text, write ONE fill-in-the-blank question about ${topic}:
${ctx}

Format (copy exactly):
QUESTION: The ___ [rest of sentence].
ANSWER: [missing word]`;

  const raw = await callOllama(prompt, 120);
  return parseFillUp(raw, marks);
}

function parseFillUp(raw, marks) {
  let qText = '';
  for (const rx of [/QUESTION:\s*(.+?)(?:\n|$)/i, /Q:\s*(.+?)(?:\n|$)/i]) {
    const m = raw.match(rx);
    if (m && m[1].trim().length > 5) { qText = m[1].trim(); break; }
  }
  let answer = '';
  for (const rx of [/ANSWER:\s*(.+?)(?:\n|$)/i, /ANS:\s*(.+?)(?:\n|$)/i]) {
    const m = raw.match(rx);
    if (m && m[1].trim().length > 0) { answer = m[1].trim(); break; }
  }
  if (!qText || !answer) { console.log('⚠ FillUp missing parts:\n', raw.substring(0,200)); return null; }
  if (!qText.includes('___')) {
    const r = qText.replace(new RegExp(answer, 'i'), '___');
    qText = r !== qText ? r : qText + ' ___';
  }
  console.log(`✅ FillUp: "${qText.substring(0,60)}" → "${answer}"`);
  return { type: 'FillUp', marks, text: qText, answer };
}

// ── True / False ──────────────────────────────────────────────
async function generateTrueFalse(ctx, topic, marks) {
  const prompt = `Based on this text, write ONE true/false statement about ${topic}:
${ctx}

Format (copy exactly):
STATEMENT: [factual statement from text]
ANSWER: True`;

  const raw = await callOllama(prompt, 100);
  return parseTrueFalse(raw, marks);
}

function parseTrueFalse(raw, marks) {
  let qText = '';
  for (const rx of [/STATEMENT:\s*(.+?)(?:\n|$)/i, /QUESTION:\s*(.+?)(?:\n|$)/i, /Q:\s*(.+?)(?:\n|$)/i]) {
    const m = raw.match(rx);
    if (m && m[1].trim().length > 5) { qText = m[1].trim(); break; }
  }
  if (!qText) { console.log('⚠ TrueFalse no statement:\n', raw.substring(0,200)); return null; }
  const ansM = raw.match(/ANSWER:\s*(True|False|TRUE|FALSE|true|false)/i);
  const answer = ansM ? (ansM[1][0].toUpperCase() + ansM[1].slice(1).toLowerCase()) : 'True';
  console.log(`✅ TrueFalse: "${qText.substring(0,60)}" → ${answer}`);
  return { type: 'TrueFalse', marks, text: qText, answer };
}

// ── Match the Following ───────────────────────────────────────
async function generateMatch(ctx, topics, marks) {
  const prompt = `Based on this text, write 4 term-definition pairs for a match question:
${ctx}

Format (copy exactly):
TERM1: [term]
DEF1: [definition]
TERM2: [term]
DEF2: [definition]
TERM3: [term]
DEF3: [definition]
TERM4: [term]
DEF4: [definition]`;

  const raw = await callOllama(prompt, 250);
  return parseMatch(raw, marks);
}

function parseMatch(raw, marks) {
  const pairs = [];
  for (let i = 1; i <= 4; i++) {
    const tM = raw.match(new RegExp(`TERM${i}[:.)]?\\s*(.+?)(?:\\n|$)`, 'i'));
    const dM = raw.match(new RegExp(`DEF${i}[:.)]?\\s*(.+?)(?:\\n|$)`, 'i'));
    if (tM && dM && tM[1].trim() && dM[1].trim()) pairs.push([tM[1].trim(), dM[1].trim()]);
  }
  if (pairs.length < 2) { console.log('⚠ Match only', pairs.length, 'pairs'); return null; }
  console.log(`✅ Match: ${pairs.length} pairs`);
  return { type: 'Match', marks, text: 'Match the following:', pairs };
}

/* ============================================================
   FALLBACK
============================================================ */
function makeFallback(type, topic, marks, id) {
  if (type === 'MCQ') return {
    id, type: 'MCQ', marks,
    text: `What is the main purpose of ${topic}?`,
    options: [`It handles core tasks in ${topic}`, 'It is not related to computers', 'It only works offline', 'It replaces the monitor'],
    answer: `It handles core tasks in ${topic}`
  };
  if (type === 'FillUp') return { id, type: 'FillUp', marks, text: `___ is a key component related to ${topic}.`, answer: topic };
  if (type === 'TrueFalse') return { id, type: 'TrueFalse', marks, text: `${topic} plays an important role in computer systems.`, answer: 'True' };
  if (type === 'Match') return {
    id, type: 'Match', marks: marks * 2, text: 'Match the following:',
    pairs: [[topic, `Related to ${topic}`], ['Input Device', 'Sends data to computer'], ['Output Device', 'Receives processed data'], ['CPU', 'Processes all instructions']]
  };
}

function buildFallback(topics, pattern, totalMarks) {
  const qs = [];
  let id = 1;
  const total = Object.values(pattern).reduce((a, b) => a + Number(b), 0) || 1;
  const m = Math.max(1, Math.floor(totalMarks / total));
  for (const type of ['MCQ', 'FillUp', 'TrueFalse', 'Match'])
    for (let i = 0; i < Number(pattern[type] || 0); i++)
      qs.push(makeFallback(type, topics[i % topics.length] || 'computers', m, id++));
  return qs;
}

/* ============================================================
   TOPIC PARSING
============================================================ */
function parseTopics(text) {
  if (!text || text.trim().length < 50) return null;
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 3);
  const chapters = [];
  let cur = null;
  const chRx = /^(chapter[\s\-_]+\d+|unit[\s\-_]+\d+|section[\s\-_]+\d+|\d+[\.\)]\s*[A-Z])/i;
  const hRx  = /^[A-Z][A-Za-z\s\-:]{4,80}$/;
  const shRx = /^[A-Z\s]{5,50}$/;
  for (const line of lines) {
    if (chRx.test(line)) { cur = { id: chapters.length+1, title: line, topics: [] }; chapters.push(cur); }
    else if (cur && (shRx.test(line)||hRx.test(line)) && !cur.topics.includes(line) && cur.topics.length < 20)
      cur.topics.push(line);
  }
  if (!chapters.length) {
    const h = lines.filter(l => hRx.test(l)||shRx.test(l)).filter((h,i,a)=>a.indexOf(h)===i).slice(0,15);
    if (h.length >= 3) return [{ id: 1, title: 'Extracted Content', topics: h }];
  }
  return chapters.length ? chapters : null;
}

function genericChapters() {
  return [
    { id: 1, title: 'Chapter 1: Introduction', topics: ['Overview', 'Key Terms', 'History', 'Applications'] },
    { id: 2, title: 'Chapter 2: Core Concepts', topics: ['Principles', 'Theories', 'Definitions'] },
    { id: 3, title: 'Chapter 3: Methods', topics: ['Techniques', 'Procedures', 'Tools'] },
    { id: 4, title: 'Chapter 4: Applications', topics: ['Case Studies', 'Examples', 'Use Cases'] },
  ];
}

/* ============================================================
   DB INIT
============================================================ */
async function initDB() {
  try {
    await run(`CREATE TABLE IF NOT EXISTS question_papers (
      id TEXT PRIMARY KEY, teacher_id TEXT NOT NULL, title TEXT NOT NULL,
      subject TEXT, class TEXT, total_marks INTEGER, duration INTEGER,
      pattern TEXT, status TEXT DEFAULT 'generating',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    await run(`CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY, paper_id TEXT NOT NULL, question_number INTEGER,
      type TEXT NOT NULL, marks INTEGER, text TEXT NOT NULL,
      options TEXT, answer TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (paper_id) REFERENCES question_papers(id) ON DELETE CASCADE)`);
    console.log('✅ Quiz DB ready');
  } catch (e) { console.error('DB init:', e); }
}
initDB();

async function saveQs(paperId, questions) {
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    await run(
      `INSERT INTO questions (id,paper_id,question_number,type,marks,text,options,answer) VALUES (?,?,?,?,?,?,?,?)`,
      [`q_${paperId}_${i+1}`, paperId, i+1, q.type, q.marks||1, q.text,
       q.options ? JSON.stringify(q.options) : null,
       q.type==='Match' ? JSON.stringify(q.pairs||[]) : (q.answer||'')]
    );
  }
}

async function notifyStudents(quizId, title, cls, section) {
  try {
    let cond = [`role='student'`, `is_active=1`], p = [];
    if (cls)     { cond.push(`class=?`);   p.push(cls); }
    if (section) { cond.push(`section=?`); p.push(section); }
    const students = await all(`SELECT id FROM users WHERE ${cond.join(' AND ')}`, p);
    for (const s of students)
      await run(`INSERT INTO notifications (id,user_id,title,message,type,link) VALUES (?,?,?,?,?,?)`,
        [uuidv4(), s.id, `📝 New Quiz: ${title}`, `"${title}" is published!`, 'quiz', '/student/quiz']);
    console.log(`✅ Notified ${students.length} students`);
  } catch (e) { console.error('notify:', e); }
}

/* ============================================================
   🔬 RAW TEST ENDPOINT
   GET /api/quiz/test-gemma  ← open in browser while logged in
   Shows exactly what Gemma returns so we can debug
============================================================ */
router.get('/test-gemma', auth, async (req, res) => {
  const results = { timestamp: new Date().toISOString(), tests: [] };

  // Step 1: Ollama reachable?
  try {
    const fetch = (await import('node-fetch')).default;
    const r = await fetch('http://localhost:11434/api/tags', { signal: AbortSignal.timeout(3000) });
    const d = await r.json();
    results.ollama_models = (d.models||[]).map(m => m.name);
    results.ollama_ok = true;
  } catch (e) {
    results.ollama_ok = false;
    results.ollama_error = e.message;
    return res.json(results);
  }

  // Step 2: Raw response — no parsing
  try {
    results.model_used = await getModelName();
    const raw = await callOllama(`Write one exam question in this exact format:
QUESTION: What is 2 + 2?
A: 3
B: 4
C: 5
D: 6
ANSWER: B`, 300);
    results.tests.push({
      test: 'raw_mcq',
      raw_response: raw,
      parse_attempt: parseMCQ(raw, 1, 'math')
    });
  } catch (e) {
    results.tests.push({ test: 'raw_mcq', error: e.message });
  }

  // Step 3: PDF stored?
  const stored = extractedTextStore.get(`${req.user.id}_textbook`);
  results.pdf_stored    = !!stored;
  results.pdf_chars     = stored ? stored.text.length : 0;
  results.pdf_filename  = stored?.filename || null;
  results.pdf_preview   = stored ? cleanText(stored.text, 400) : null;

  // Step 4: If PDF exists, try one real MCQ
  if (stored) {
    try {
      const ctx = getRelevantContext(cleanText(stored.text, 1500), 'computer', 1200);
      const q = await generateMCQ(ctx, 'computers', 1);
      results.tests.push({ test: 'pdf_mcq_real', question: q, success: !!q });
    } catch (e) {
      results.tests.push({ test: 'pdf_mcq_real', error: e.message });
    }
  }

  res.json(results);
});

/* ============================================================
   OLLAMA STATUS
============================================================ */
router.get('/ollama-status', auth, async (req, res) => {
  const model = await getModelName();
  res.json({ running: !!model, model: model||'none' });
});

/* ============================================================
   PARSE TEXTBOOK
============================================================ */
router.post('/parse-textbook', auth, roleCheck('teacher'), upload.single('textbook'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!['.pdf','.docx','.txt'].includes(ext))
      return res.status(400).json({ message: 'Use PDF, DOCX, or TXT.' });

    const text = await extractText(req.file.path, ext);
    if (!text || text.trim().length < 50) {
      return res.json({ success: true, chapters: genericChapters(), filename: req.file.originalname,
        parseMethod: 'generic', textExtracted: 0 });
    }

    extractedTextStore.set(`${req.user.id}_textbook`, { text, filename: req.file.originalname, storedAt: Date.now() });
    console.log(`✅ PDF stored: ${text.length} chars for user ${req.user.id}`);

    const chapters = parseTopics(text) || genericChapters();
    res.json({ success: true, chapters, filename: req.file.originalname, textExtracted: text.length,
      parseMethod: 'content', message: `✅ Extracted ${text.length} characters from PDF.` });
  } catch (e) {
    console.error('parse-textbook:', e);
    res.json({ success: true, chapters: genericChapters(),
      filename: req.file?.originalname||'unknown', parseMethod: 'error-fallback' });
  }
});

/* ============================================================
   GENERATE QUESTIONS
============================================================ */
router.post('/generate-questions', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const { title, subject, class: cls, topics, pattern, totalMarks, duration } = req.body;
    if (!topics || !Array.isArray(topics) || !topics.length)
      return res.status(400).json({ message: 'Topics required' });

    const paperId = `paper_${Date.now()}_${Math.random().toString(36).substr(2,8)}`;
    await run(
      `INSERT INTO question_papers (id,teacher_id,title,subject,class,total_marks,duration,pattern,status) VALUES (?,?,?,?,?,?,?,?,?)`,
      [paperId, req.user.id, title||'Quiz', subject||'', cls||'',
       totalMarks||20, duration||30, JSON.stringify(pattern||{}), 'generating']
    );

    const stored  = extractedTextStore.get(`${req.user.id}_textbook`);
    const pdfText = stored ? stored.text : null;
    console.log(`\n🚀 Paper ${paperId} | PDF: ${pdfText ? pdfText.length+' chars' : 'NONE'} | Topics: ${topics.join(', ')}`);

    generateAsync(paperId, topics, pattern, totalMarks, pdfText).catch(async e => {
      console.error('generateAsync crash:', e);
      await saveQs(paperId, buildFallback(topics, pattern, totalMarks));
      await run(`UPDATE question_papers SET status='completed', updated_at=CURRENT_TIMESTAMP WHERE id=?`, [paperId]);
    });

    // 3-min safety net
    setTimeout(async () => {
      try {
        const p = await get(`SELECT status FROM question_papers WHERE id=?`, [paperId]);
        if (p?.status === 'generating') {
          console.log('⏰ Safety timeout:', paperId);
          const fb = buildFallback(topics, pattern, totalMarks);
          for (let i = 0; i < fb.length; i++) {
            const q = fb[i];
            await run(
              `INSERT OR IGNORE INTO questions (id,paper_id,question_number,type,marks,text,options,answer) VALUES (?,?,?,?,?,?,?,?)`,
              [`q_${paperId}_t${i+1}`, paperId, i+1, q.type, q.marks||1, q.text,
               q.options ? JSON.stringify(q.options) : null,
               q.type==='Match' ? JSON.stringify(q.pairs||[]) : (q.answer||'')]
            );
          }
          await run(`UPDATE question_papers SET status='completed', updated_at=CURRENT_TIMESTAMP WHERE id=?`, [paperId]);
        }
      } catch (e) { console.error('timeout err:', e); }
    }, 600000);

    res.json({ success: true, paperId });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

/* ============================================================
   CORE GENERATOR
============================================================ */
async function generateAsync(paperId, topics, pattern, totalMarks, pdfText) {
  try {
    const model = await getModelName();
    if (!model) {
      console.log('⚠ Ollama offline → fallback');
      await saveQs(paperId, buildFallback(topics, pattern, totalMarks));
      await run(`UPDATE question_papers SET status='completed', updated_at=CURRENT_TIMESTAMP WHERE id=?`, [paperId]);
      return;
    }

    const totalQ    = Object.values(pattern).reduce((a,b) => a+Number(b), 0) || 1;
    const marksEach = Math.max(1, Math.floor(totalMarks / totalQ));
    const fullClean = pdfText ? cleanText(pdfText, 1500) : null;

    if (fullClean) console.log(`📄 PDF: ${fullClean.length} chars`);
    else           console.log(`⚠ No PDF — topic mode`);

    const allQs = [];
    let idx = 1;

    for (let i = 0; i < Number(pattern.MCQ||0); i++) {
      const topic = topics[i % topics.length];
      try {
        const ctx = fullClean ? getRelevantContext(fullClean, topic, 600) : `This question is about: ${topic}`;
        const q = await generateMCQ(ctx, topic, marksEach);
        allQs.push(q ? {...q, id: idx++} : makeFallback('MCQ', topic, marksEach, idx++));
      } catch (e) { console.error(`MCQ ${i+1}:`, e.message); allQs.push(makeFallback('MCQ', topic, marksEach, idx++)); }
    }

    for (let i = 0; i < Number(pattern.FillUp||0); i++) {
      const topic = topics[i % topics.length];
      try {
        const ctx = fullClean ? getRelevantContext(fullClean, topic, 600) : `This question is about: ${topic}`;
        const q = await generateFillUp(ctx, topic, marksEach);
        allQs.push(q ? {...q, id: idx++} : makeFallback('FillUp', topic, marksEach, idx++));
      } catch (e) { console.error(`FillUp ${i+1}:`, e.message); allQs.push(makeFallback('FillUp', topic, marksEach, idx++)); }
    }

    for (let i = 0; i < Number(pattern.TrueFalse||0); i++) {
      const topic = topics[i % topics.length];
      try {
        const ctx = fullClean ? getRelevantContext(fullClean, topic, 600) : `This question is about: ${topic}`;
        const q = await generateTrueFalse(ctx, topic, marksEach);
        allQs.push(q ? {...q, id: idx++} : makeFallback('TrueFalse', topic, marksEach, idx++));
      } catch (e) { console.error(`TrueFalse ${i+1}:`, e.message); allQs.push(makeFallback('TrueFalse', topic, marksEach, idx++)); }
    }

    for (let i = 0; i < Number(pattern.Match||0); i++) {
      try {
        const ctx = fullClean || topics.slice(0,6).join(', ');
        const q = await generateMatch(ctx, topics, marksEach * 2);
        allQs.push(q ? {...q, id: idx++} : makeFallback('Match', topics[0]||'topic', marksEach, idx++));
      } catch (e) { console.error(`Match ${i+1}:`, e.message); allQs.push(makeFallback('Match', topics[0]||'topic', marksEach, idx++)); }
    }

    await saveQs(paperId, allQs);
    await run(`UPDATE question_papers SET status='completed', updated_at=CURRENT_TIMESTAMP WHERE id=?`, [paperId]);
    console.log(`\n✅ Paper ${paperId} done — ${allQs.length} questions`);

  } catch (e) {
    console.error('generateAsync fatal:', e);
    try { await run(`UPDATE question_papers SET status='failed', updated_at=CURRENT_TIMESTAMP WHERE id=?`, [paperId]); } catch {}
  }
}

/* ============================================================
   PAPER ROUTES
============================================================ */
router.get('/paper-status/:paperId', auth, async (req, res) => {
  try {
    const p = await get(`SELECT * FROM question_papers WHERE id=?`, [req.params.paperId]);
    if (!p) return res.status(404).json({ message: 'Not found' });
    res.json({ paperId: p.id, status: p.status, title: p.title });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.get('/paper/:paperId', auth, async (req, res) => {
  try {
    const paper = await get(`SELECT * FROM question_papers WHERE id=?`, [req.params.paperId]);
    if (!paper) return res.status(404).json({ message: 'Not found' });
    const qs = await all(`SELECT * FROM questions WHERE paper_id=? ORDER BY question_number`, [req.params.paperId]);
    const parsed = qs.map(q => {
      const p = {...q};
      if (q.options) { try { p.options = JSON.parse(q.options); } catch {} }
      if (q.type==='Match') { try { p.pairs = JSON.parse(q.answer); delete p.answer; } catch { p.pairs=[]; } }
      return p;
    });
    res.json({ paper: {...paper, pattern: JSON.parse(paper.pattern||'{}')}, questions: parsed });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.get('/my-papers', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const papers = await all(
      `SELECT p.*, COUNT(q.id) as question_count FROM question_papers p
       LEFT JOIN questions q ON p.id=q.paper_id WHERE p.teacher_id=?
       GROUP BY p.id ORDER BY p.created_at DESC`, [req.user.id]);
    res.json({ papers });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.delete('/paper/:paperId', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const p = await get(`SELECT id FROM question_papers WHERE id=? AND teacher_id=?`, [req.params.paperId, req.user.id]);
    if (!p) return res.status(404).json({ message: 'Not found' });
    await run(`DELETE FROM question_papers WHERE id=?`, [req.params.paperId]);
    res.json({ message: 'Deleted' });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

/* ============================================================
   QUIZ PREVIEW
============================================================ */
router.get('/:quizId/preview', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const quiz = await get(`SELECT * FROM quizzes WHERE id=? AND teacher_id=?`, [req.params.quizId, req.user.id]);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    let questions = [];
    try { questions = JSON.parse(quiz.questions||'[]'); } catch {}
    res.json({ success: true, quiz: {
      ...quiz, questions,
      question_pattern: (() => { try { return JSON.parse(quiz.question_pattern||'{}'); } catch { return {}; } })()
    }});
  } catch (e) { res.status(500).json({ message: e.message }); }
});

/* ============================================================
   TEACHER QUIZ CRUD
============================================================ */
router.post('/', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const { title, subject, class: cls, section, timer, maxMarks, difficulty,
            questions, question_pattern, status, target_class, target_section, target_subject } = req.body;
    if (!title||!subject||!cls) return res.status(400).json({ message: 'Title, subject, class required' });
    if (!questions?.length)     return res.status(400).json({ message: 'Questions required' });
    const id = uuidv4(), now = Math.floor(Date.now()/1000), pub = status==='published';
    await run(
      `INSERT INTO quizzes (id,title,subject,class,section,teacher_id,timer,max_marks,difficulty,questions,question_pattern,status,published_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, title, target_subject||subject||'', target_class||cls||'', target_section||section||'',
       req.user.id, timer||30, maxMarks||20, difficulty||'medium',
       JSON.stringify(questions), JSON.stringify(question_pattern||{}),
       pub?'published':'draft', pub?now:null, now]
    );
    if (pub) await notifyStudents(id, title, target_class||cls, target_section||section);
    res.json({ success: true, quizId: id, message: pub?'Published!':'Saved as draft.' });
  } catch (e) { console.error('create quiz:', e); res.status(500).json({ message: e.message }); }
});

router.get('/teacher', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const qs = await all(
      `SELECT q.*,
        (SELECT COUNT(*) FROM quiz_submissions s WHERE s.quiz_id=q.id) as total_submissions,
        (SELECT COUNT(*) FROM quiz_views v WHERE v.quiz_id=q.id) as total_views,
        (SELECT ROUND(AVG(s2.percentage),1) FROM quiz_submissions s2 WHERE s2.quiz_id=q.id) as avg_score
       FROM quizzes q WHERE q.teacher_id=? ORDER BY q.created_at DESC`, [req.user.id]);
    res.json(qs);
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.delete('/:quizId', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const q = await get(`SELECT id FROM quizzes WHERE id=? AND teacher_id=?`, [req.params.quizId, req.user.id]);
    if (!q) return res.status(404).json({ message: 'Not found' });
    await run(`DELETE FROM quizzes WHERE id=?`, [req.params.quizId]);
    res.json({ message: 'Deleted' });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.put('/:quizId/publish', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const q = await get(`SELECT * FROM quizzes WHERE id=? AND teacher_id=?`, [req.params.quizId, req.user.id]);
    if (!q) return res.status(404).json({ message: 'Not found' });
    const now = Math.floor(Date.now()/1000);
    await run(`UPDATE quizzes SET status='published', published_at=? WHERE id=?`, [now, req.params.quizId]);
    await notifyStudents(q.id, q.title, q.class, q.section);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.get('/:quizId/analytics', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const quiz = await get(`SELECT * FROM quizzes WHERE id=? AND teacher_id=?`, [req.params.quizId, req.user.id]);
    if (!quiz) return res.status(404).json({ message: 'Not found' });
    const subs = await all(
      `SELECT qs.*, u.full_name as student_name, u.class, u.section, u.roll_number
       FROM quiz_submissions qs JOIN users u ON qs.student_id=u.id
       WHERE qs.quiz_id=? ORDER BY qs.submitted_at DESC`, [req.params.quizId]);
    const views = await all(
      `SELECT qv.*, u.full_name as student_name FROM quiz_views qv JOIN users u ON qv.student_id=u.id WHERE qv.quiz_id=?`,
      [req.params.quizId]);
    let cond=[`role='student'`,`is_active=1`], p=[];
    if (quiz.class)   { cond.push(`class=?`);   p.push(quiz.class); }
    if (quiz.section) { cond.push(`section=?`); p.push(quiz.section); }
    const tot = await get(`SELECT COUNT(*) as count FROM users WHERE ${cond.join(' AND ')}`, p);
    const avg = subs.length ? Math.round(subs.reduce((s,r)=>s+(r.percentage||0),0)/subs.length) : 0;
    res.json({
      quiz: {...quiz, questions: JSON.parse(quiz.questions||'[]')},
      submissions: subs, viewers: views,
      totalStudents: tot?.count||0,
      pendingStudents: Math.max(0,(tot?.count||0)-subs.length),
      avgScore: avg
    });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.post('/submissions/:subId/badge', auth, roleCheck('teacher'), async (req, res) => {
  try {
    const { badge_name, badge_icon, badge_color, reason } = req.body;
    const sub = await get(`SELECT * FROM quiz_submissions WHERE id=?`, [req.params.subId]);
    if (!sub) return res.status(404).json({ message: 'Not found' });
    await run(
      `INSERT INTO student_badges (id,student_id,given_by,badge_name,badge_icon,badge_color,reason,reference_type,reference_id) VALUES (?,?,?,?,?,?,?,'quiz',?)`,
      [uuidv4(), sub.student_id, req.user.id, badge_name, badge_icon||'🏆', badge_color||'#f59e0b', reason||'', sub.quiz_id]);
    await run(`INSERT INTO notifications (id,user_id,title,message,type) VALUES (?,?,?,?,'badge')`,
      [uuidv4(), sub.student_id, `🏆 ${badge_name}`, reason||`Badge earned!`]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

/* ============================================================
   STUDENT ROUTES
============================================================ */
router.get('/:quizId/progress', auth, roleCheck('student'), async (req, res) => {
  try {
    const p = await get(`SELECT * FROM quiz_progress WHERE quiz_id=? AND student_id=?`, [req.params.quizId, req.user.id]);
    if (!p) return res.json({ found: false });
    res.json({ found: true,
      answers: (() => { try { return JSON.parse(p.answers||'{}'); } catch { return {}; } })(),
      currentQuestion: p.current_question||0, timeRemaining: p.time_remaining||0, lastSaved: p.last_saved||0 });
  } catch { res.json({ found: false }); }
});

router.post('/:quizId/save-progress', auth, roleCheck('student'), async (req, res) => {
  try {
    const { answers, currentQuestion, timeRemaining } = req.body;
    const now = Math.floor(Date.now()/1000);
    await run(
      `INSERT INTO quiz_progress (id,quiz_id,student_id,answers,current_question,time_remaining,last_saved) VALUES (?,?,?,?,?,?,?)
       ON CONFLICT(quiz_id,student_id) DO UPDATE SET answers=excluded.answers, current_question=excluded.current_question, time_remaining=excluded.time_remaining, last_saved=excluded.last_saved`,
      [uuidv4(), req.params.quizId, req.user.id, JSON.stringify(answers||{}), currentQuestion||0, timeRemaining||0, now]);
    res.json({ success: true });
  } catch { res.json({ success: false }); }
});

router.get('/student', auth, roleCheck('student'), async (req, res) => {
  try {
    const student = await get(`SELECT * FROM users WHERE id=?`, [req.user.id]);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    const qs = await all(
      `SELECT q.*, (SELECT COUNT(*) FROM quiz_submissions s WHERE s.quiz_id=q.id AND s.student_id=?) as attempted
       FROM quizzes q WHERE q.status='published' AND q.class=? AND (q.section='' OR q.section IS NULL OR q.section=?)
       ORDER BY q.created_at DESC`,
      [req.user.id, student.class||'', student.section||'']);
    for (const q of qs) {
      try { await run(`INSERT OR IGNORE INTO quiz_views (id,quiz_id,student_id) VALUES (?,?,?)`, [uuidv4(), q.id, req.user.id]); }
      catch {}
    }
    res.json(qs.map(q => ({
      ...q,
      questions: (() => { try { return JSON.parse(q.questions||'[]'); } catch { return []; } })(),
      attempted: (q.attempted||0) > 0
    })));
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.get('/student/my-results', auth, roleCheck('student'), async (req, res) => {
  try {
    const rows = await all(
      `SELECT qs.*, q.title, q.subject, q.class, q.section FROM quiz_submissions qs
       JOIN quizzes q ON qs.quiz_id=q.id WHERE qs.student_id=? ORDER BY qs.submitted_at DESC`, [req.user.id]);
    res.json(rows);
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.post('/:quizId/submit', auth, roleCheck('student'), async (req, res) => {
  try {
    const { answers, time_taken } = req.body;
    const quiz = await get(`SELECT * FROM quizzes WHERE id=? AND status='published'`, [req.params.quizId]);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    const already = await get(`SELECT id FROM quiz_submissions WHERE quiz_id=? AND student_id=?`, [req.params.quizId, req.user.id]);
    if (already) return res.status(400).json({ message: 'Already submitted' });

    const questions = (() => { try { return JSON.parse(quiz.questions||'[]'); } catch { return []; } })();
    let obtained = 0;
    questions.forEach((q, i) => {
      const sa = Array.isArray(answers) ? answers[i] : answers[q.id];
      if (!sa) return;
      if (q.type==='MCQ'||q.type==='FillUp') {
        if (sa.toString().toLowerCase().trim() === (q.answer||'').toString().toLowerCase().trim())
          obtained += q.marks||0;
      } else if (q.type==='TrueFalse') {
        const n = v => String(v).trim().toLowerCase();
        if (['true','1','yes'].includes(n(sa)) === ['true','1','yes'].includes(n(q.answer)))
          obtained += q.marks||0;
      }
    });

    const total = questions.reduce((s,q) => s+(q.marks||0), 0);
    const pct   = total>0 ? Math.round((obtained/total)*100) : 0;
    await run(
      `INSERT INTO quiz_submissions (id,quiz_id,student_id,answers,obtained_marks,total_marks,percentage,time_taken) VALUES (?,?,?,?,?,?,?,?)`,
      [uuidv4(), req.params.quizId, req.user.id, JSON.stringify(answers), obtained, total, pct, time_taken||0]);
    try { await run(`DELETE FROM quiz_progress WHERE quiz_id=? AND student_id=?`, [req.params.quizId, req.user.id]); } catch {}
    res.json({ success: true, obtained_marks: obtained, total_marks: total, percentage: pct });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

module.exports = router;