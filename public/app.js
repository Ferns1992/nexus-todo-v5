// --- Elements ---
const authView = document.getElementById('auth-view');
const appView = document.getElementById('app-view');
const userDashboard = document.getElementById('user-dashboard');
const adminDashboard = document.getElementById('admin-dashboard');

const authForm = document.getElementById('auth-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const toggleAuthBtn = document.getElementById('toggle-auth-btn');
const authTitle = document.getElementById('auth-title');
const authSubtitle = document.getElementById('auth-subtitle');
const authSubmitBtn = document.getElementById('auth-submit-btn');
const logoutBtn = document.getElementById('logout-btn');

let isLoginMode = true;
let currentUser = null;

// --- Initialization ---
async function init() {
  try {
    const res = await fetch('/api/me');
    if (res.ok) {
      currentUser = await res.json();
      showApp();
    } else {
      showAuth();
    }
  } catch (err) {
    showAuth();
  }
}

// --- Auth UI Logic ---
toggleAuthBtn.addEventListener('click', (e) => {
  e.preventDefault();
  isLoginMode = !isLoginMode;
  if(isLoginMode) {
    authTitle.innerText = 'Welcome Back';
    authSubtitle.innerText = 'Welcome to your secure portal.';
    authSubmitBtn.innerText = 'Login';
    document.getElementById('toggle-auth-text').innerHTML = `Don't have an account? <a href="#" id="toggle-auth-btn">Register here</a>`;
  } else {
    authTitle.innerText = 'Create Account';
    authSubtitle.innerText = 'Join the private beta. Approval required.';
    authSubmitBtn.innerText = 'Register';
    document.getElementById('toggle-auth-text').innerHTML = `Already registered? <a href="#" id="toggle-auth-btn">Login here</a>`;
  }
  
  // Re-attach listener
  document.getElementById('toggle-auth-btn').addEventListener('click', arguments.callee);
});

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  
  const endpoint = isLoginMode ? '/api/login' : '/api/register';
  
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    
    const data = await res.json();
    
    if (res.ok) {
      if(isLoginMode) {
        currentUser = data.user;
        usernameInput.value = '';
        passwordInput.value = '';
        showApp();
        showToast('Welcome back!', 'success');
      } else {
        showToast(data.message, 'info');
        // Switch to login
        document.getElementById('toggle-auth-btn').click();
      }
    } else {
      showToast(data.error || 'Authentication error', 'error');
    }
  } catch (err) {
    showToast('Network error', 'error');
  }
});

logoutBtn.addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  currentUser = null;
  showAuth();
});

// --- View Toggles ---
function showAuth() {
  appView.classList.remove('active');
  authView.classList.add('active');
}

function showApp() {
  authView.classList.remove('active');
  appView.classList.add('active');
  
  document.getElementById('display-username').innerText = currentUser.username;
  document.getElementById('display-role').innerText = currentUser.role;
  
  // Load User Data
  loadTodos();
  loadNotes();
  
  if (currentUser.role === 'admin') {
    adminDashboard.classList.remove('hidden');
    adminDashboard.classList.add('active');
    loadAdminData();
    setupAdminTabs();
  } else {
    adminDashboard.classList.remove('active');
    adminDashboard.classList.add('hidden');
  }
}

// --- Toast Notifications ---
function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerText = msg;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.animation = 'fadeOut 0.3s forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// --- Data Fetching & Rendering (User) ---
async function loadTodos() {
  const res = await fetch('/api/todos');
  const todos = await res.json();
  const list = document.getElementById('todo-list');
  list.innerHTML = '';
  
  todos.forEach(t => {
    const li = document.createElement('li');
    li.className = `item ${t.is_done ? 'done' : ''}`;
    li.innerHTML = `
      <span>${escapeHTML(t.title)}</span>
      <div class="item-actions">
        <button class="icon-btn btn-done" onclick="toggleTodo(${t.id}, ${t.is_done})">✓</button>
        <button class="icon-btn btn-del" onclick="deleteTodo(${t.id})">✗</button>
      </div>
    `;
    list.appendChild(li);
  });
}

document.getElementById('add-todo-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('new-todo');
  if(!input.value) return;
  
  await fetch('/api/todos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: input.value })
  });
  input.value = '';
  loadTodos();
});

window.toggleTodo = async (id, currentStatus) => {
  await fetch(`/api/todos/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_done: !currentStatus })
  });
  loadTodos();
};

window.deleteTodo = async (id) => {
  await fetch(`/api/todos/${id}`, { method: 'DELETE' });
  loadTodos();
};

// Notes logic
async function loadNotes() {
  const res = await fetch('/api/notes');
  const notes = await res.json();
  const list = document.getElementById('notes-list');
  list.innerHTML = '';
  
  notes.forEach(n => {
    const div = document.createElement('div');
    div.className = 'note-card';
    div.innerHTML = `
      <p>${escapeHTML(n.content)}</p>
      <div class="note-actions">
        <button class="icon-btn btn-del" onclick="deleteNote(${n.id})">🗑</button>
      </div>
    `;
    list.appendChild(div);
  });
}

document.getElementById('add-note-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('new-note');
  if(!input.value) return;
  
  await fetch('/api/notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: input.value })
  });
  input.value = '';
  loadNotes();
});

window.deleteNote = async (id) => {
  await fetch(`/api/notes/${id}`, { method: 'DELETE' });
  loadNotes();
};

// --- Admin Section ---
function setupAdminTabs() {
  const btns = document.querySelectorAll('.tab-btn');
  const contents = document.querySelectorAll('.tab-content');
  
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.remove('active'));
      contents.forEach(c => c.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(btn.dataset.target).classList.add('active');
    });
  });
}

async function loadAdminData() {
  const res = await fetch('/api/admin/system');
  const data = await res.json();
  
  // Users Table
  const tbody = document.getElementById('admin-users-list');
  tbody.innerHTML = '';
  data.users.forEach(u => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${u.id}</td>
      <td>${escapeHTML(u.username)}</td>
      <td>${u.role}</td>
      <td><span class="status-badge ${u.status === 'approved' ? 'status-approved' : 'status-pending'}">${u.status}</span></td>
      <td>
        ${u.status === 'pending' ? `<button class="ghost-btn small" onclick="approveUser(${u.id})">Approve</button>` : ''}
        <button class="ghost-btn small" onclick="rejectUser(${u.id})">Delete</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  
  // System Data
  const todosList = document.getElementById('admin-all-todos');
  todosList.innerHTML = '';
  data.allTodos.forEach(t => {
    const li = document.createElement('li');
    li.className = 'item';
    li.innerHTML = `<span>[${escapeHTML(t.username)}] ${escapeHTML(t.title)}</span><span>${t.is_done ? '✓' : ''}</span>`;
    todosList.appendChild(li);
  });
  
  const notesList = document.getElementById('admin-all-notes');
  notesList.innerHTML = '';
  data.allNotes.forEach(n => {
    const li = document.createElement('li');
    li.className = 'item';
    li.innerHTML = `<span>[${escapeHTML(n.username)}] ${escapeHTML(n.content.substring(0,30))}...</span>`;
    notesList.appendChild(li);
  });
}

window.approveUser = async (id) => {
  await fetch(`/api/admin/users/${id}/approve`, { method: 'POST' });
  showToast('User approved', 'success');
  loadAdminData();
};
window.rejectUser = async (id) => {
  if(!confirm('Delete this user completely?')) return;
  await fetch(`/api/admin/users/${id}/reject`, { method: 'POST' });
  showToast('User deleted', 'info');
  loadAdminData();
};

document.getElementById('admin-create-user-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const u = document.getElementById('admin-new-username').value;
  const p = document.getElementById('admin-new-password').value;
  const r = document.getElementById('admin-new-role').value;
  
  const res = await fetch('/api/admin/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: u, password: p, role: r })
  });
  if(res.ok) {
    showToast('User created successfully', 'success');
    document.getElementById('admin-new-username').value = '';
    document.getElementById('admin-new-password').value = '';
    loadAdminData();
  } else {
    showToast('Failed to create user', 'error');
  }
});

// Utilities
function escapeHTML(str) {
  if(!str) return '';
  const div = document.createElement('div');
  div.innerText = str;
  return div.innerHTML;
}

// Start
init();
