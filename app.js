/* ==============================================================
   OfficeSync V2 — App Logic  (Vanilla JS, No Backend)
   Auth, Router, Custom Dropdowns, Notifications, Activity Feed
   ============================================================== */

// ── Mock Database Seeds ───────────────────────────────────────
const SEED_TICKETS = [
  { id: 'TKT-001', employeeName: 'Jane Cooper', issue: 'Laptop screen flickering intermittently during video calls.', status: 'Pending', priority: 'High', date: '2026-02-22' },
  { id: 'TKT-002', employeeName: 'Marcus Chen', issue: 'Cannot connect to office printer on 3rd floor.', status: 'Pending', priority: 'Medium', date: '2026-02-22' },
  { id: 'TKT-003', employeeName: 'Aisha Patel', issue: 'Email client crashes on startup after latest update.', status: 'In Progress', priority: 'Critical', date: '2026-02-21' },
  { id: 'TKT-004', employeeName: 'Tom Rivera', issue: 'VPN disconnects every 10 minutes.', status: 'In Progress', priority: 'High', date: '2026-02-20' },
  { id: 'TKT-005', employeeName: 'Emily Watson', issue: 'Keyboard keys sticking - need replacement.', status: 'Completed', priority: 'Low', date: '2026-02-18' },
];

const SEED_INVENTORY = [
  { id: 'INV-001', itemName: 'USB-C Docking Station', stock: 12, price: 89.99, icon: '🔌' },
  { id: 'INV-002', itemName: 'Wireless Mouse', stock: 34, price: 29.99, icon: '🖱️' },
  { id: 'INV-003', itemName: 'Mechanical Keyboard', stock: 8, price: 74.99, icon: '⌨️' },
  { id: 'INV-004', itemName: '27" Monitor', stock: 5, price: 349.99, icon: '🖥️' },
  { id: 'INV-005', itemName: 'Webcam HD 1080p', stock: 18, price: 49.99, icon: '📷' },
  { id: 'INV-006', itemName: 'Ethernet Cable (3m)', stock: 50, price: 9.99, icon: '🔗' },
  { id: 'INV-007', itemName: 'Laptop Stand', stock: 15, price: 39.99, icon: '💻' },
  { id: 'INV-008', itemName: 'Noise-Cancelling Headset', stock: 7, price: 129.99, icon: '🎧' },
];

const SEED_ORDERS = [
  { id: 'ORD-001', itemName: 'Mechanical Keyboard', requestedBy: 'Jane Cooper', qty: 1, status: 'Requested', date: '2026-02-22' },
  { id: 'ORD-002', itemName: 'USB-C Docking Station', requestedBy: 'Aisha Patel', qty: 2, status: 'Requested', date: '2026-02-21' },
  { id: 'ORD-003', itemName: '27" Monitor', requestedBy: 'Tom Rivera', qty: 1, status: 'Dispatched', date: '2026-02-19' },
];

// ── localStorage Helpers ──────────────────────────────────────
function loadData(key, seed) {
  try {
    const raw = localStorage.getItem('officesync_' + key);
    if (raw) return JSON.parse(raw);
  } catch (_) { /* ignore */ }
  return JSON.parse(JSON.stringify(seed));
}
function saveData(key, data) {
  try { localStorage.setItem('officesync_' + key, JSON.stringify(data)); }
  catch (_) { /* localStorage may be blocked */ }
}

// ── Application State ─────────────────────────────────────────
let tickets = loadData('tickets', SEED_TICKETS);
let inventory = loadData('inventory', SEED_INVENTORY);
let orders = loadData('orders', SEED_ORDERS);
let users = loadData('users', []);
let activities = loadData('activities', []);
let notifications = loadData('notifications', []);

let ticketCounter = Math.max(tickets.length, ...tickets.map(t => parseInt(t.id.replace('TKT-', ''))));
let orderCounter = Math.max(orders.length, ...orders.map(o => parseInt(o.id.replace('ORD-', ''))));

function persist() {
  saveData('tickets', tickets);
  saveData('inventory', inventory);
  saveData('orders', orders);
  saveData('users', users);
  saveData('activities', activities);
  saveData('notifications', notifications);
}

// ── Utility ───────────────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function nextTicketId() { return 'TKT-' + String(++ticketCounter).padStart(3, '0'); }
function nextOrderId() { return 'ORD-' + String(++orderCounter).padStart(3, '0'); }

function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function timeAgo(date) {
  const now = new Date();
  const d = new Date(date);
  const diff = Math.floor((now - d) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  return Math.floor(diff / 86400) + 'd ago';
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// ── Toast ─────────────────────────────────────────────────────
function toast(message, icon = '✅') {
  const container = $('#toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span class="toast-icon">${icon}</span><span>${message}</span>`;
  container.appendChild(el);
  setTimeout(() => { el.classList.add('toast-exit'); }, 2800);
  setTimeout(() => { el.remove(); }, 3200);
}

// ── Button Ripple Effect ──────────────────────────────────────
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.btn');
  if (!btn) return;
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  ripple.style.width = ripple.style.height = size + 'px';
  ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
  ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
  btn.appendChild(ripple);
  setTimeout(() => ripple.remove(), 600);
});

// ── Clock ─────────────────────────────────────────────────────
function updateClock() {
  const el = $('#time-display');
  if (!el) return;
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  el.textContent = `${h}:${m}:${s}`;
}
setInterval(updateClock, 1000);

// ===================================================================
//  CUSTOM DROPDOWN COMPONENT
// ===================================================================
function initCustomSelects() {
  $$('.custom-select').forEach(select => {
    const trigger = select.querySelector('.custom-select-trigger');
    const options = select.querySelectorAll('.custom-select-option');

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      // Close all other dropdowns
      $$('.custom-select.open').forEach(s => {
        if (s !== select) s.classList.remove('open');
      });
      select.classList.toggle('open');
    });

    options.forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const value = opt.dataset.value;
        const text = opt.textContent.trim();

        // Update visual
        select.dataset.value = value;
        select.querySelector('.custom-select-value').textContent = text;
        options.forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        select.classList.remove('open');

        // Dispatch change event
        select.dispatchEvent(new CustomEvent('change', { detail: { value, text } }));
      });
    });
  });

  // Close dropdowns on outside click
  document.addEventListener('click', () => {
    $$('.custom-select.open').forEach(s => s.classList.remove('open'));
  });
}

// ===================================================================
//  AUTH SYSTEM
// ===================================================================
let currentUser = null;

function loadSession() {
  try {
    const raw = sessionStorage.getItem('officesync_session');
    if (raw) currentUser = JSON.parse(raw);
  } catch (_) { /* ignore */ }
}

function saveSession() {
  try { sessionStorage.setItem('officesync_session', JSON.stringify(currentUser)); }
  catch (_) { }
}

function clearSession() {
  try { sessionStorage.removeItem('officesync_session'); }
  catch (_) { }
  currentUser = null;
}

// Sign Up
$('#signup-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#signup-name').value.trim();
  const email = $('#signup-email').value.trim().toLowerCase();
  const password = $('#signup-password').value;
  const roleSelect = $('#signup-role-select');
  const role = roleSelect.dataset.value;

  // Validate
  if (!name || !email || !password) {
    $('#signup-error').textContent = 'Please fill in all fields.';
    return;
  }
  if (users.find(u => u.email === email)) {
    $('#signup-error').textContent = 'An account with this email already exists.';
    return;
  }

  // Create user
  const user = { name, email, password, role, createdAt: new Date().toISOString() };
  users.push(user);
  currentUser = user;
  persist();
  saveSession();
  toast(`Welcome to OfficeSync, ${name}!`, '🎉');
  navigateTo('dashboard');
});

// Sign In
$('#signin-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = $('#signin-email').value.trim().toLowerCase();
  const password = $('#signin-password').value;

  if (!email || !password) {
    $('#signin-error').textContent = 'Please enter email and password.';
    return;
  }

  const user = users.find(u => u.email === email && u.password === password);
  if (!user) {
    $('#signin-error').textContent = 'Invalid email or password.';
    return;
  }

  currentUser = user;
  saveSession();
  toast(`Welcome back, ${user.name}!`, '👋');
  navigateTo('dashboard');
});

// Logout
$('#logout-btn').addEventListener('click', () => {
  clearSession();
  toast('Signed out successfully.', '👋');
  navigateTo('signin');
});

// ===================================================================
//  ROUTER
// ===================================================================
const pages = {
  signin: $('#page-signin'),
  signup: $('#page-signup'),
  dashboard: $('#page-dashboard'),
};

function navigateTo(page) {
  window.location.hash = page;
}

function handleRoute() {
  const hash = window.location.hash.replace('#', '') || 'signin';

  // Hide all pages
  Object.values(pages).forEach(p => {
    p.classList.remove('active', 'page-enter');
  });

  // Auth guard
  if (hash === 'dashboard') {
    if (!currentUser) {
      window.location.hash = 'signin';
      return;
    }
    setupDashboard();
    pages.dashboard.classList.add('active', 'page-enter');
    return;
  }

  // If logged in, redirect to dashboard
  if (currentUser && (hash === 'signin' || hash === 'signup')) {
    window.location.hash = 'dashboard';
    return;
  }

  if (pages[hash]) {
    pages[hash].classList.add('active', 'page-enter');
  } else {
    pages.signin.classList.add('active', 'page-enter');
  }
}

window.addEventListener('hashchange', handleRoute);

// ===================================================================
//  DASHBOARD SETUP
// ===================================================================
function setupDashboard() {
  if (!currentUser) return;

  updateClock();

  // Update user menu
  const initials = currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  $('#user-avatar').textContent = initials;
  $('#user-menu-name').textContent = currentUser.name;
  const roleLabels = { employee: 'Employee', technician: 'Technician', supplier: 'Supplier' };
  $('#user-menu-role').textContent = roleLabels[currentUser.role] || 'Employee';

  // Set static role badge in nav
  const roleIcons = { employee: '👤', technician: '🔧', supplier: '📦' };
  const roleIcon = roleIcons[currentUser.role] || '👤';
  $('#role-badge-pill').textContent = `${roleIcon} ${roleLabels[currentUser.role]}`;

  // Set greeting
  const greeting = getGreeting();
  const nameFirst = currentUser.name.split(' ')[0];
  $$('.greeting').forEach(el => { el.textContent = `${greeting}, ${nameFirst}`; });

  // Auto-fill employee name
  const empNameField = $('#emp-name');
  if (empNameField) empNameField.value = currentUser.name;

  // Switch to correct dashboard
  switchRole(currentUser.role);
}

// ===== USER MENU ===================================================
$('#user-avatar').addEventListener('click', (e) => {
  e.stopPropagation();
  $('#user-menu').classList.toggle('open');
});
document.addEventListener('click', () => {
  $('#user-menu').classList.remove('open');
});

// ===== NOTIFICATIONS ===============================================
function addNotification(text, icon = '🔔') {
  notifications.unshift({ text, icon, time: new Date().toISOString() });
  if (notifications.length > 20) notifications.pop();
  persist();
  renderNotifications();
}

function renderNotifications() {
  const badge = $('#notif-badge');
  const list = $('#notif-list');
  const count = notifications.length;

  badge.textContent = count > 9 ? '9+' : count;
  badge.classList.toggle('show', count > 0);

  list.innerHTML = '';
  if (count === 0) {
    list.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:2rem;font-size:.85rem">No notifications</p>';
    return;
  }
  notifications.forEach(n => {
    const div = document.createElement('div');
    div.className = 'notif-item';
    div.innerHTML = `
      <span class="notif-item-icon">${n.icon}</span>
      <div class="notif-item-content">
        <div class="notif-item-text">${n.text}</div>
        <div class="notif-item-time">${timeAgo(n.time)}</div>
      </div>
    `;
    list.appendChild(div);
  });
}

$('#notif-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  $('#notif-panel').classList.toggle('open');
});
document.addEventListener('click', (e) => {
  const panel = $('#notif-panel');
  if (!panel.contains(e.target)) panel.classList.remove('open');
});
$('#clear-notifs').addEventListener('click', () => {
  notifications = [];
  persist();
  renderNotifications();
  toast('Notifications cleared', '🧹');
});

// ===== ACTIVITY FEED ===============================================
function addActivity(text, icon = '📡') {
  activities.unshift({ text, icon, time: new Date().toISOString() });
  if (activities.length > 30) activities.pop();
  persist();
  renderActivityFeed();
}

function renderActivityFeed() {
  const feed = $('#activity-feed');
  if (!feed) return;
  feed.innerHTML = '';
  if (activities.length === 0) {
    feed.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:2rem;font-size:.85rem">No recent activity</p>';
    return;
  }
  activities.slice(0, 15).forEach(a => {
    const div = document.createElement('div');
    div.className = 'activity-item';
    div.innerHTML = `
      <span class="activity-icon">${a.icon}</span>
      <div>
        <div class="activity-text">${a.text}</div>
        <div class="activity-time">${timeAgo(a.time)}</div>
      </div>
    `;
    feed.appendChild(div);
  });
}

// ===== ROLE SWITCHING ==============================================
const dashboards = {
  employee: $('#employee-dashboard'),
  technician: $('#technician-dashboard'),
  supplier: $('#supplier-dashboard'),
};

function switchRole(role) {
  Object.values(dashboards).forEach(d => d.classList.remove('active'));
  if (dashboards[role]) {
    dashboards[role].classList.add('active');
  }
  renderAll();
}


// ===== STATS BARS ==================================================
function renderStats() {
  const pending = tickets.filter(t => t.status === 'Pending').length;
  const progress = tickets.filter(t => t.status === 'In Progress').length;
  const completed = tickets.filter(t => t.status === 'Completed').length;
  const ordersPending = orders.filter(o => o.status === 'Requested').length;

  const es = $('#employee-stats');
  if (es) es.innerHTML = `
    <div class="stat-chip"><span class="dot dot-pending"></span>${pending} Pending</div>
    <div class="stat-chip"><span class="dot dot-progress"></span>${progress} In Progress</div>
    <div class="stat-chip"><span class="dot dot-completed"></span>${completed} Resolved</div>
  `;
  const ts = $('#tech-stats');
  if (ts) ts.innerHTML = `
    <div class="stat-chip"><span class="dot dot-pending"></span>${pending} Pending</div>
    <div class="stat-chip"><span class="dot dot-progress"></span>${progress} Active</div>
    <div class="stat-chip"><span class="dot dot-completed"></span>${completed} Closed</div>
  `;
  const ss = $('#supplier-stats');
  if (ss) ss.innerHTML = `
    <div class="stat-chip"><span class="dot dot-orders"></span>${ordersPending} Awaiting Dispatch</div>
    <div class="stat-chip"><span class="dot dot-completed"></span>${orders.filter(o => o.status === 'Dispatched').length} Dispatched</div>
  `;
}

// ===== EMPLOYEE: TICKET FORM =======================================
$('#ticket-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#emp-name').value.trim();
  const issue = $('#emp-issue').value.trim();
  const prioritySelect = $('#priority-select');
  const priority = prioritySelect.dataset.value;
  if (!name || !issue) return;

  const ticket = {
    id: nextTicketId(),
    employeeName: name,
    issue,
    status: 'Pending',
    priority,
    date: todayISO(),
  };
  tickets.push(ticket);
  addActivity(`<strong>${name}</strong> submitted ticket <strong>${ticket.id}</strong> — ${issue.substring(0, 50)}...`, '🎫');
  addNotification(`New ticket ${ticket.id} from ${name}`, '🎫');
  persist();
  renderAll();
  toast(`Ticket ${ticket.id} submitted!`, '🎫');
  $('#emp-issue').value = '';
});

// ===== EMPLOYEE: MY TICKETS ========================================
function renderEmployeeTickets() {
  const tbody = $('#employee-tickets-table tbody');
  if (!tbody) return;
  tbody.innerHTML = '';
  const sorted = [...tickets].reverse();
  if (sorted.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-secondary);padding:2rem">No tickets yet</td></tr>';
    return;
  }
  sorted.forEach(t => {
    const statusClass = t.status === 'Pending' ? 'badge-pending' : t.status === 'In Progress' ? 'badge-inprogress' : 'badge-completed';
    const prioClass = 'badge-' + t.priority.toLowerCase();
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${t.id}</strong></td>
      <td>${t.issue}</td>
      <td><span class="badge ${prioClass}">${t.priority}</span></td>
      <td><span class="badge ${statusClass}">${t.status}</span></td>
      <td>${t.date}</td>
    `;
    tbody.appendChild(tr);
  });
}

// ===== EMPLOYEE: INVENTORY =========================================
function renderInventory() {
  const container = $('#inventory-list');
  if (!container) return;
  container.innerHTML = '';
  inventory.forEach(item => {
    const div = document.createElement('div');
    div.className = 'inv-card';
    div.innerHTML = `
      <div class="inv-card-name">${item.icon} ${item.itemName}</div>
      <div class="inv-card-meta">
        <span>📦 ${item.stock} in stock</span>
        <span>💰 $${item.price.toFixed(2)}</span>
      </div>
      <button class="btn btn-primary btn-sm" data-inv-id="${item.id}" ${item.stock <= 0 ? 'disabled style="opacity:.4;cursor:not-allowed"' : ''}>
        ${item.stock <= 0 ? 'Out of Stock' : 'Request Item →'}
      </button>
    `;
    container.appendChild(div);
  });

  container.querySelectorAll('[data-inv-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const invItem = inventory.find(i => i.id === btn.dataset.invId);
      if (!invItem || invItem.stock <= 0) return;
      const requester = currentUser ? currentUser.name : 'Current Employee';
      const order = {
        id: nextOrderId(),
        itemName: invItem.itemName,
        requestedBy: requester,
        qty: 1,
        status: 'Requested',
        date: todayISO(),
      };
      orders.push(order);
      invItem.stock--;
      addActivity(`<strong>${requester}</strong> requested <strong>${invItem.itemName}</strong>`, '📦');
      addNotification(`New supply request: ${invItem.itemName}`, '📦');
      persist();
      renderAll();
      toast(`Requested "${invItem.itemName}"`, '📦');
    });
  });
}

// ===== DIAGNOSTIC ASSISTANT ========================================
const diagnosticTree = {
  start: {
    question: 'What category does your issue fall under?',
    options: [
      { label: '💻 Hardware Issue', icon: '💻', next: 'hardware' },
      { label: '🖥️ Software Issue', icon: '🖥️', next: 'software' },
      { label: '🌐 Network / Connectivity', icon: '🌐', next: 'network' },
      { label: '🔒 Account / Access', icon: '🔒', next: 'account' },
    ]
  },
  hardware: {
    question: 'Have you tried restarting the device?',
    options: [
      { label: '✅ Yes, still not working', icon: '✅', next: 'hw_restart_yes' },
      { label: '❌ No, I have not tried yet', icon: '❌', next: 'hw_restart_no' },
    ]
  },
  hw_restart_no: {
    result: true, icon: '🔄', title: 'Try Restarting First',
    message: 'Please restart the device and wait 60 seconds. If the issue persists after restart, submit a ticket marked as a Hardware issue.',
  },
  hw_restart_yes: {
    question: 'Is there any visible physical damage?',
    options: [
      { label: '⚠️ Yes, there is damage', icon: '⚠️', next: 'hw_damage' },
      { label: '👍 No visible damage', icon: '👍', next: 'hw_no_damage' },
    ]
  },
  hw_damage: {
    result: true, icon: '🚨', title: 'Hardware Replacement Needed',
    message: 'Physical damage detected. Please submit a High-priority ticket and include a photo if possible. A technician will assess the device for repair or replacement.',
  },
  hw_no_damage: {
    result: true, icon: '🔧', title: 'Diagnostic Ticket Recommended',
    message: 'The device appears functional but the issue persists. Submit a ticket with detailed symptoms so a technician can run hardware diagnostics.',
  },
  software: {
    question: 'Is the issue with a specific application or the whole system?',
    options: [
      { label: '📱 Specific Application', icon: '📱', next: 'sw_app' },
      { label: '🖥️ Whole System (OS)', icon: '🖥️', next: 'sw_os' },
    ]
  },
  sw_app: {
    question: 'Have you tried reinstalling or updating the application?',
    options: [
      { label: '✅ Yes, still broken', icon: '✅', next: 'sw_app_done' },
      { label: '❌ No', icon: '❌', next: 'sw_app_try' },
    ]
  },
  sw_app_try: {
    result: true, icon: '🔄', title: 'Try Updating / Reinstalling',
    message: 'Please update the application to the latest version. If that does not work, uninstall and reinstall it. Submit a ticket if the problem continues.',
  },
  sw_app_done: {
    result: true, icon: '🐛', title: 'Software Bug — Submit Ticket',
    message: 'This is likely a software bug. Submit a Medium-priority ticket with the application name, version, and exact error messages.',
  },
  sw_os: {
    result: true, icon: '🖥️', title: 'System-Level Issue',
    message: 'OS-level problems may require admin access. Submit a High-priority ticket. A technician will remotely access your system to diagnose.',
  },
  network: {
    question: 'Are other devices also affected?',
    options: [
      { label: '👥 Yes, multiple devices', icon: '👥', next: 'net_multi' },
      { label: '☝️ No, only mine', icon: '☝️', next: 'net_single' },
    ]
  },
  net_multi: {
    result: true, icon: '🌐', title: 'Network Outage Detected',
    message: 'This may be a broader network issue. Submit a Critical-priority ticket so the IT team can investigate the infrastructure.',
  },
  net_single: {
    question: 'Have you tried forgetting and reconnecting to the network?',
    options: [
      { label: '✅ Yes, no luck', icon: '✅', next: 'net_reconnect_done' },
      { label: '❌ Not yet', icon: '❌', next: 'net_reconnect_try' },
    ]
  },
  net_reconnect_try: {
    result: true, icon: '📶', title: 'Reset Network Connection',
    message: 'Go to your network settings, forget the Wi-Fi network, and reconnect. Also try toggling airplane mode. Submit a ticket if it still fails.',
  },
  net_reconnect_done: {
    result: true, icon: '📶', title: 'Network Configuration Issue',
    message: 'Your device may need its network adapter reset. Submit a Medium-priority ticket and a technician will assist.',
  },
  account: {
    question: 'What kind of access issue are you experiencing?',
    options: [
      { label: '🔑 Forgot Password', icon: '🔑', next: 'acc_password' },
      { label: '🚫 Account Locked / Disabled', icon: '🚫', next: 'acc_locked' },
      { label: '📂 Missing Permissions', icon: '📂', next: 'acc_perms' },
    ]
  },
  acc_password: {
    result: true, icon: '🔑', title: 'Password Reset',
    message: 'Use the self-service password reset link on the login page. If you do not have a recovery method set up, submit a Low-priority ticket.',
  },
  acc_locked: {
    result: true, icon: '🔓', title: 'Account Unlock Required',
    message: 'Your account may have been locked due to too many failed attempts. Submit a Medium-priority ticket and the IT admin will unlock it within 30 minutes.',
  },
  acc_perms: {
    result: true, icon: '📂', title: 'Permission Request',
    message: 'Access changes need manager approval. Submit a Low-priority ticket with the resource name and your manager name for authorization.',
  },
};

function renderDiagnosticStep(stepKey) {
  const step = diagnosticTree[stepKey];
  const body = $('#diagnostic-body');

  if (step.result) {
    body.innerHTML = `
      <div class="diag-result">
        <div class="diag-result-icon">${step.icon}</div>
        <h3>${step.title}</h3>
        <p>${step.message}</p>
        <button class="btn btn-primary" id="diag-restart">Start Over</button>
        <button class="btn btn-secondary" id="diag-close-result" style="margin-left:.5rem">Close</button>
      </div>
    `;
    $('#diag-restart').addEventListener('click', () => renderDiagnosticStep('start'));
    $('#diag-close-result').addEventListener('click', closeDiagnosticModal);
    return;
  }

  let optionsHTML = step.options.map(opt => `
    <div class="diag-option" data-next="${opt.next}">
      <span class="diag-option-icon">${opt.icon}</span>
      <span>${opt.label}</span>
    </div>
  `).join('');

  body.innerHTML = `
    <div class="diag-step">
      <div class="diag-question">${step.question}</div>
      <div class="diag-options">${optionsHTML}</div>
    </div>
  `;

  body.querySelectorAll('.diag-option').forEach(opt => {
    opt.addEventListener('click', () => renderDiagnosticStep(opt.dataset.next));
  });
}

function openDiagnosticModal() {
  renderDiagnosticStep('start');
  $('#diagnostic-modal').classList.add('show');
}
function closeDiagnosticModal() {
  $('#diagnostic-modal').classList.remove('show');
}

$('#open-diagnostic-btn').addEventListener('click', openDiagnosticModal);
$('#close-diagnostic').addEventListener('click', closeDiagnosticModal);
$('#diagnostic-modal').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeDiagnosticModal();
});

// ===== TECHNICIAN: KANBAN ==========================================
function renderKanban() {
  const columns = {
    'Pending': $('#kanban-pending'),
    'In Progress': $('#kanban-inprogress'),
    'Completed': $('#kanban-completed'),
  };
  if (!columns['Pending']) return;

  Object.values(columns).forEach(c => c.innerHTML = '');
  const counts = { 'Pending': 0, 'In Progress': 0, 'Completed': 0 };

  tickets.forEach(t => {
    counts[t.status]++;
    const card = document.createElement('div');
    card.className = 'k-card';
    const prioClass = 'badge-' + t.priority.toLowerCase();

    let actionBtn = '';
    if (t.status === 'Pending') {
      actionBtn = `<button class="btn btn-info btn-sm" data-action="progress" data-id="${t.id}">Start →</button>`;
    } else if (t.status === 'In Progress') {
      actionBtn = `<button class="btn btn-success btn-sm" data-action="complete" data-id="${t.id}">Complete ✓</button>`;
    } else {
      actionBtn = `<span class="badge badge-completed">✓ Resolved</span>`;
    }

    card.innerHTML = `
      <div class="k-card-top">
        <span class="k-card-id">${t.id}</span>
        <span class="badge ${prioClass}">${t.priority}</span>
      </div>
      <div class="k-card-issue">${t.issue}</div>
      <div class="k-card-footer">
        <span class="k-card-user">👤 ${t.employeeName}</span>
        ${actionBtn}
      </div>
    `;
    columns[t.status].appendChild(card);
  });

  $('#count-pending').textContent = counts['Pending'];
  $('#count-inprogress').textContent = counts['In Progress'];
  $('#count-completed').textContent = counts['Completed'];

  // Action listeners
  $$('[data-action="progress"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ticket = tickets.find(t => t.id === btn.dataset.id);
      if (ticket) {
        ticket.status = 'In Progress';
        addActivity(`Technician started working on <strong>${ticket.id}</strong>`, '🔧');
        addNotification(`${ticket.id} is now In Progress`, '🔧');
        persist();
        renderAll();
        toast(`${ticket.id} moved to In Progress`, '🔧');
      }
    });
  });

  $$('[data-action="complete"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ticket = tickets.find(t => t.id === btn.dataset.id);
      if (ticket) {
        ticket.status = 'Completed';
        addActivity(`<strong>${ticket.id}</strong> has been resolved`, '✅');
        addNotification(`${ticket.id} marked as Completed`, '✅');
        persist();
        renderAll();
        toast(`${ticket.id} marked Completed!`, '✅');
      }
    });
  });
}

// ===== SUPPLIER: ORDERS ============================================
function renderOrders() {
  const tbody = $('#orders-table tbody');
  if (!tbody) return;
  tbody.innerHTML = '';
  if (orders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);padding:2rem">No orders yet</td></tr>';
    return;
  }
  orders.forEach(o => {
    const statusClass = o.status === 'Requested' ? 'badge-requested' : 'badge-dispatched';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${o.id}</strong></td>
      <td>${o.itemName}</td>
      <td>${o.requestedBy}</td>
      <td>${o.qty}</td>
      <td><span class="badge ${statusClass}">${o.status}</span></td>
      <td>
        ${o.status === 'Requested'
        ? `<button class="btn btn-success btn-sm" data-dispatch="${o.id}">Approve & Dispatch</button>`
        : '<span style="color:var(--text-secondary);font-size:.82rem">Dispatched ✓</span>'
      }
      </td>
    `;
    tbody.appendChild(tr);
  });

  $$('[data-dispatch]').forEach(btn => {
    btn.addEventListener('click', () => {
      const order = orders.find(o => o.id === btn.dataset.dispatch);
      if (order) {
        order.status = 'Dispatched';
        addActivity(`Order <strong>${order.id}</strong> (${order.itemName}) dispatched`, '🚚');
        addNotification(`${order.id} has been dispatched`, '🚚');
        persist();
        renderAll();
        toast(`${order.id} dispatched!`, '🚚');
      }
    });
  });
}

// ===== RENDER ALL ==================================================
function renderAll() {
  renderStats();
  renderEmployeeTickets();
  renderInventory();
  renderKanban();
  renderOrders();
  renderActivityFeed();
  renderNotifications();
}

// ===== INIT ========================================================
initCustomSelects();
loadSession();
handleRoute();
