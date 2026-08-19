/* ===========================
   TASKFLOW — App Logic
   =========================== */

// ─── State ───────────────────────────────────────────────
let tasks = JSON.parse(localStorage.getItem('taskflow_tasks') || '[]');
let currentFilter = 'all';
let selectedPriority = 'low';
let searchQuery = '';
let isDark = localStorage.getItem('taskflow_theme') !== 'light';
let draggedId = null;

// ─── DOM Refs ─────────────────────────────────────────────
const taskInput      = document.getElementById('taskInput');
const addBtn         = document.getElementById('addBtn');
const taskList       = document.getElementById('taskList');
const emptyState     = document.getElementById('emptyState');
const filterTabs     = document.querySelectorAll('.filter-tab');
const clearCompleted = document.getElementById('clearCompleted');
const completedCount = document.getElementById('completedCount');
const totalCount     = document.getElementById('totalCount');
const progressFill   = document.getElementById('progressFill');
const progressPercent= document.getElementById('progressPercent');
const progressSection= document.getElementById('progressSection');
const priorityBtns   = document.querySelectorAll('.priority-btn');
const dueDateInput   = document.getElementById('dueDateInput');
const recurrenceSelect = document.getElementById('recurrenceSelect');
const searchInput    = document.getElementById('searchInput');
const searchClear    = document.getElementById('searchClear');
const themeToggle    = document.getElementById('themeToggle');

// ─── Theme ───────────────────────────────────────────────
function applyTheme() {
  document.body.classList.toggle('light', !isDark);
  localStorage.setItem('taskflow_theme', isDark ? 'dark' : 'light');
}

themeToggle.addEventListener('click', () => {
  isDark = !isDark;
  applyTheme();
});

applyTheme();

// ─── Priority Selector ───────────────────────────────────
priorityBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    selectedPriority = btn.dataset.priority;
    priorityBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// ─── Add Task ─────────────────────────────────────────────
addBtn.addEventListener('click', addTask);
taskInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') addTask();
});

function addTask() {
  const text = taskInput.value.trim();
  if (!text) {
    taskInput.classList.add('shake');
    taskInput.addEventListener('animationend', () => taskInput.classList.remove('shake'), { once: true });
    return;
  }

  const task = {
    id: crypto.randomUUID(),
    text,
    priority: selectedPriority,
    completed: false,
    createdAt: Date.now(),
    dueDate: dueDateInput.value || null,
    recurrence: recurrenceSelect.value,
  };

  tasks.unshift(task);
  saveTasks();
  renderTasks();
  taskInput.value = '';
  dueDateInput.value = '';
  recurrenceSelect.value = 'none';
  taskInput.focus();
}

// ─── Delete Task ──────────────────────────────────────────
function deleteTask(id) {
  const el = document.querySelector(`[data-id="${id}"]`);
  if (el) {
    el.classList.add('removing');
    el.addEventListener('animationend', () => {
      tasks = tasks.filter(t => t.id !== id);
      saveTasks();
      renderTasks();
    }, { once: true });
  }
}

// ─── Toggle Complete ──────────────────────────────────────
function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  task.completed = !task.completed;

  // Handle recurring tasks: when completed, schedule next occurrence
  if (task.completed && task.recurrence && task.recurrence !== 'none') {
    scheduleNextRecurrence(task);
  }

  saveTasks();
  renderTasks();
}

function scheduleNextRecurrence(task) {
  const next = { ...task };
  next.id = crypto.randomUUID();
  next.completed = false;
  next.createdAt = Date.now();

  // Calculate next due date
  if (task.dueDate) {
    const date = new Date(task.dueDate);
    switch (task.recurrence) {
      case 'daily':   date.setDate(date.getDate() + 1); break;
      case 'weekly':  date.setDate(date.getDate() + 7); break;
      case 'monthly': date.setMonth(date.getMonth() + 1); break;
    }
    next.dueDate = date.toISOString().split('T')[0];
  } else {
    next.dueDate = null;
  }

  // Add at beginning so it shows up first
  tasks.unshift(next);
}

// ─── Edit Task ────────────────────────────────────────────
function startEdit(id) {
  const el = document.querySelector(`[data-id="${id}"]`);
  if (!el) return;

  const textEl = el.querySelector('.task-text');
  const task = tasks.find(t => t.id === id);
  if (!task || !textEl) return;

  // Create edit input
  const input = document.createElement('input');
  input.type = 'text';
  input.value = task.text;
  input.className = 'task-edit-input';
  input.maxLength = 150;

  textEl.replaceWith(input);
  input.focus();
  input.select();

  const save = () => {
    const newText = input.value.trim();
    if (newText && newText !== task.text) {
      task.text = newText;
      saveTasks();
    }
    renderTasks();
  };

  input.addEventListener('blur', save);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') save();
    if (e.key === 'Escape') renderTasks();
  });
}

// ─── Clear Completed ─────────────────────────────────────
clearCompleted.addEventListener('click', () => {
  const completed = tasks.filter(t => t.completed);
  if (completed.length === 0) return;

  const els = document.querySelectorAll('.task-item.completed');
  els.forEach(el => el.classList.add('removing'));

  setTimeout(() => {
    tasks = tasks.filter(t => !t.completed);
    saveTasks();
    renderTasks();
  }, 320);
});

// ─── Filter Tabs ─────────────────────────────────────────
filterTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    currentFilter = tab.dataset.filter;
    filterTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    renderTasks();
  });
});

// ─── Search ──────────────────────────────────────────────
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value.trim().toLowerCase();
  searchClear.classList.toggle('visible', searchQuery.length > 0);
  renderTasks();
});

searchClear.addEventListener('click', () => {
  searchInput.value = '';
  searchQuery = '';
  searchClear.classList.remove('visible');
  renderTasks();
});

// ─── Drag & Drop ─────────────────────────────────────────
function handleDragStart(e) {
  draggedId = this.dataset.id;
  this.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', draggedId);
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  this.classList.add('drag-over');
}

function handleDragLeave(e) {
  this.classList.remove('drag-over');
}

function handleDrop(e) {
  e.preventDefault();
  this.classList.remove('drag-over');

  const targetId = this.dataset.id;
  if (draggedId && draggedId !== targetId) {
    const fromIdx = tasks.findIndex(t => t.id === draggedId);
    const toIdx = tasks.findIndex(t => t.id === targetId);

    if (fromIdx !== -1 && toIdx !== -1) {
      const [moved] = tasks.splice(fromIdx, 1);
      tasks.splice(toIdx, 0, moved);
      saveTasks();
      renderTasks();
    }
  }
  draggedId = null;
}

function handleDragEnd(e) {
  this.classList.remove('dragging');
  document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
  draggedId = null;
}

// ─── Render ──────────────────────────────────────────────
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

function renderTasks() {
  let filtered = tasks;

  // Apply status filter
  if (currentFilter === 'active')    filtered = tasks.filter(t => !t.completed);
  if (currentFilter === 'completed') filtered = tasks.filter(t => t.completed);

  // Apply search filter
  if (searchQuery) {
    filtered = filtered.filter(t => t.text.toLowerCase().includes(searchQuery));
  }

  // Sort: high → medium → low (secondary: newest first within same priority)
  filtered = [...filtered].sort((a, b) => {
    const diff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (diff !== 0) return diff;
    return b.createdAt - a.createdAt;
  });

  taskList.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.classList.add('visible');
  } else {
    emptyState.classList.remove('visible');
    filtered.forEach((task, index) => {
      const li = createTaskElement(task, index);
      taskList.appendChild(li);
    });
  }

  updateStats();
}

function createTaskElement(task, index) {
  const li = document.createElement('li');
  li.className = `task-item${task.completed ? ' completed' : ''}`;
  li.dataset.id = task.id;
  li.dataset.priority = task.priority;
  li.draggable = true;
  li.style.animationDelay = `${index * 0.04}s`;

  const timeAgo = formatTime(task.createdAt);
  const dueBadge = getDueBadge(task);

  li.innerHTML = `
    <div class="drag-handle" title="Drag to reorder">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <circle cx="3" cy="3" r="1.2" fill="currentColor"/>
        <circle cx="9" cy="3" r="1.2" fill="currentColor"/>
        <circle cx="3" cy="6" r="1.2" fill="currentColor"/>
        <circle cx="9" cy="6" r="1.2" fill="currentColor"/>
        <circle cx="3" cy="9" r="1.2" fill="currentColor"/>
        <circle cx="9" cy="9" r="1.2" fill="currentColor"/>
      </svg>
    </div>
    <div class="task-checkbox" role="checkbox" aria-checked="${task.completed}" tabindex="0" title="${task.completed ? 'Mark incomplete' : 'Mark complete'}">
      <svg class="check-icon" width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path d="M2 6L5 9L10 3" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </div>
    <div class="task-body">
      <span class="task-text">${escapeHtml(task.text)}</span>
      <div class="task-meta">
        <span class="task-priority-badge ${task.priority}">${task.priority}</span>
        ${dueBadge}
        ${task.recurrence && task.recurrence !== 'none' ? `<span class="task-recur-badge">↻ ${task.recurrence}</span>` : ''}
        <span class="task-time">${timeAgo}</span>
      </div>
    </div>
    <div class="task-actions">
      <button class="action-btn delete-btn" title="Delete task">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </button>
    </div>
  `;

  // Checkbox toggle
  const checkbox = li.querySelector('.task-checkbox');
  checkbox.addEventListener('click', () => toggleTask(task.id));
  checkbox.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleTask(task.id); }
  });

  // Delete button
  li.querySelector('.delete-btn').addEventListener('click', () => deleteTask(task.id));

  // Double-click to edit
  li.querySelector('.task-text').addEventListener('dblclick', () => startEdit(task.id));

  // Drag & drop
  li.addEventListener('dragstart', handleDragStart);
  li.addEventListener('dragover', handleDragOver);
  li.addEventListener('dragleave', handleDragLeave);
  li.addEventListener('drop', handleDrop);
  li.addEventListener('dragend', handleDragEnd);

  return li;
}

function getDueBadge(task) {
  if (!task.dueDate) return '';

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(task.dueDate + 'T00:00:00');
  const diff = due - today;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  let label = '';
  let cls = '';

  if (days < 0) {
    label = `${Math.abs(days)}d overdue`;
    cls = 'overdue';
  } else if (days === 0) {
    label = 'Due today';
    cls = 'today';
  } else if (days === 1) {
    label = 'Due tomorrow';
    cls = '';
  } else {
    label = `Due in ${days}d`;
    cls = '';
  }

  return `<span class="task-due-badge ${cls}">${label}</span>`;
}

// ─── Stats & Progress ─────────────────────────────────────
function updateStats() {
  const total     = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  const pct       = total === 0 ? 0 : Math.round((completed / total) * 100);

  completedCount.textContent = completed;
  totalCount.textContent     = total;
  progressFill.style.width   = pct + '%';
  progressPercent.textContent= pct + '%';

  if (total > 0) {
    progressSection.classList.add('visible');
  } else {
    progressSection.classList.remove('visible');
  }
}

// ─── Helpers ─────────────────────────────────────────────
function saveTasks() {
  localStorage.setItem('taskflow_tasks', JSON.stringify(tasks));
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTime(ts) {
  const diff = Date.now() - ts;
  const s = Math.floor(diff / 1000);
  if (s < 60)  return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60)  return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

// ─── Background Particles ─────────────────────────────────
function createParticles() {
  const container = document.getElementById('bgParticles');
  const colors = ['#7c5cfc', '#b44ff5', '#4fc3f7', '#34d399', '#fbbf24'];

  for (let i = 0; i < 25; i++) {
    const p = document.createElement('div');
    p.className = 'particle';

    const size = Math.random() * 4 + 2;
    const color = colors[Math.floor(Math.random() * colors.length)];
    const left = Math.random() * 100;
    const duration = Math.random() * 20 + 15;
    const delay = Math.random() * 20;

    p.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${left}%;
      background: ${color};
      animation-duration: ${duration}s;
      animation-delay: -${delay}s;
      box-shadow: 0 0 ${size * 3}px ${color};
    `;

    container.appendChild(p);
  }
}

// ─── Shake animation (inline) ────────────────────────────
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
  @keyframes shake {
    0%,100% { transform: translateX(0); }
    20%      { transform: translateX(-8px); }
    40%      { transform: translateX(8px); }
    60%      { transform: translateX(-5px); }
    80%      { transform: translateX(5px); }
  }
  .shake { animation: shake 0.4s ease; border-color: var(--high) !important; }
`;
document.head.appendChild(shakeStyle);

// ─── Init ─────────────────────────────────────────────────
createParticles();
renderTasks();
