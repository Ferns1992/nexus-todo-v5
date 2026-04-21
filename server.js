const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

// Database setup
const Database = require('better-sqlite3');
const dbPath = process.env.DB_PATH || './app.db';
const db = new Database(dbPath);

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'user',
    status TEXT DEFAULT 'pending'
  );
  
  CREATE TABLE IF NOT EXISTS todos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    is_done INTEGER DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users (id)
  );
  
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    content TEXT,
    FOREIGN KEY (user_id) REFERENCES users (id)
  );
`);

// Seed Admin User
const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
if (!adminExists) {
  const hash = bcrypt.hashSync('admin', 10);
  db.prepare('INSERT INTO users (username, password_hash, role, status) VALUES (?, ?, ?, ?)').run('admin', hash, 'admin', 'approved');
  console.log('Admin user seeded (admin/admin)');
}

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Sessions
app.use(session({
  secret: 'super-secret-key', // Hardcoded for simplicity in this demo
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Set true for HTTPS
}));

// Static files (frontend)
app.use(express.static(path.join(__dirname, 'public')));

// Middleware to check if logged in
const requireAuth = (req, res, next) => {
  if (req.session.userId) return next();
  res.status(401).json({ error: 'Unauthorized' });
};

// Middleware to check admin role
const requireAdmin = (req, res, next) => {
  if (req.session.userId && req.session.userRole === 'admin') return next();
  res.status(403).json({ error: 'Forbidden' });
};

// =======================
//   AUTH ROUTES
// =======================

app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password are required' });

  try {
    const hash = bcrypt.hashSync(password, 10);
    const stmt = db.prepare('INSERT INTO users (username, password_hash, role, status) VALUES (?, ?, ?, ?)');
    stmt.run(username, hash, 'user', 'pending');
    res.json({ message: 'Registration successful! Waiting for admin approval.' });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(400).json({ error: 'Username already exists' });
    }
    res.status(500).json({ error: 'Database error' });
  }
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  
  if (user.status !== 'approved') {
    return res.status(403).json({ error: 'Account pending admin approval' });
  }
  
  const match = bcrypt.compareSync(password, user.password_hash);
  if (!match) return res.status(401).json({ error: 'Invalid credentials' });
  
  req.session.userId = user.id;
  req.session.username = user.username;
  req.session.userRole = user.role;
  
  res.json({ message: 'Login successful', user: { id: user.id, username: user.username, role: user.role } });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Logged out' });
});

app.get('/api/me', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not logged in' });
  res.json({ id: req.session.userId, username: req.session.username, role: req.session.userRole });
});

// =======================
//   ADMIN ROUTES
// =======================

// Get all system data (users, pending users, etc.)
app.get('/api/admin/system', requireAdmin, (req, res) => {
  const users = db.prepare("SELECT id, username, role, status FROM users WHERE username != 'admin'").all();
  // We can fetch todos and notes as well, to let admin see everything
  const allTodos = db.prepare("SELECT t.*, u.username FROM todos t JOIN users u ON t.user_id = u.id").all();
  const allNotes = db.prepare("SELECT n.*, u.username FROM notes n JOIN users u ON n.user_id = u.id").all();
  
  res.json({ users, allTodos, allNotes });
});

// Approve user
app.post('/api/admin/users/:id/approve', requireAdmin, (req, res) => {
  db.prepare("UPDATE users SET status = 'approved' WHERE id = ?").run(req.params.id);
  res.json({ message: 'User approved' });
});

// Reject/Delete user
app.post('/api/admin/users/:id/reject', requireAdmin, (req, res) => {
  // optionally delete their todos and notes first, or CASCADE
  db.prepare("DELETE FROM notes WHERE user_id = ?").run(req.params.id);
  db.prepare("DELETE FROM todos WHERE user_id = ?").run(req.params.id);
  db.prepare("DELETE FROM users WHERE id = ?").run(req.params.id);
  res.json({ message: 'User rejected/deleted' });
});

// Create user directly (approved)
app.post('/api/admin/users', requireAdmin, (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Missing fields' });
  try {
    const hash = bcrypt.hashSync(password, 10);
    const r = role === 'admin' ? 'admin' : 'user';
    db.prepare("INSERT INTO users (username, password_hash, role, status) VALUES (?, ?, ?, 'approved')").run(username, hash, r);
    res.json({ message: 'User created' });
  } catch (err) {
    res.status(400).json({ error: 'Error creating user. Username might exist.' });
  }
});

// =======================
//   TODO ROUTES
// =======================

app.get('/api/todos', requireAuth, (req, res) => {
  const todos = db.prepare('SELECT * FROM todos WHERE user_id = ?').all(req.session.userId);
  res.json(todos);
});

app.post('/api/todos', requireAuth, (req, res) => {
  const { title } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });
  
  const info = db.prepare('INSERT INTO todos (user_id, title, is_done) VALUES (?, ?, 0)').run(req.session.userId, title);
  res.json({ id: info.lastInsertRowid, user_id: req.session.userId, title, is_done: 0 });
});

app.put('/api/todos/:id', requireAuth, (req, res) => {
  const { is_done, title } = req.body;
  const id = req.params.id;
  
  // Verify ownership
  const todo = db.prepare('SELECT * FROM todos WHERE id = ? AND user_id = ?').get(id, req.session.userId);
  if (!todo) return res.status(404).json({ error: 'Not found or not authorized' });
  
  if (is_done !== undefined) {
    db.prepare('UPDATE todos SET is_done = ? WHERE id = ?').run(is_done ? 1 : 0, id);
  }
  if (title !== undefined) {
    db.prepare('UPDATE todos SET title = ? WHERE id = ?').run(title, id);
  }
  res.json({ message: 'Updated' });
});

app.delete('/api/todos/:id', requireAuth, (req, res) => {
  const result = db.prepare('DELETE FROM todos WHERE id = ? AND user_id = ?').run(req.params.id, req.session.userId);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found or not authorized' });
  res.json({ message: 'Deleted' });
});

// =======================
//   NOTE ROUTES
// =======================

app.get('/api/notes', requireAuth, (req, res) => {
  const notes = db.prepare('SELECT * FROM notes WHERE user_id = ?').all(req.session.userId);
  res.json(notes);
});

app.post('/api/notes', requireAuth, (req, res) => {
  const { content } = req.body;
  const info = db.prepare('INSERT INTO notes (user_id, content) VALUES (?, ?)').run(req.session.userId, content || '');
  res.json({ id: info.lastInsertRowid, user_id: req.session.userId, content: content || '' });
});

app.put('/api/notes/:id', requireAuth, (req, res) => {
  const { content } = req.body;
  const id = req.params.id;
  
  const note = db.prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?').get(id, req.session.userId);
  if (!note) return res.status(404).json({ error: 'Not found or not authorized' });
  
  db.prepare('UPDATE notes SET content = ? WHERE id = ?').run(content, id);
  res.json({ message: 'Updated' });
});

app.delete('/api/notes/:id', requireAuth, (req, res) => {
  const result = db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(req.params.id, req.session.userId);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found or not authorized' });
  res.json({ message: 'Deleted' });
});

// Start Server
const PORT = process.env.PORT || 3090;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
