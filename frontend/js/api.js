// ═══════════════════════════════════════════════════════════════════════════
// API Helper — shared fetch wrapper for all frontend pages
// ═══════════════════════════════════════════════════════════════════════════

const API_BASE = '/api';

// ── Generic request helper ─────────────────────────────────────────────────
async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const config = {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options
  };

  try {
    const response = await fetch(url, config);

    if (response.status === 401) {
      // Not authenticated — redirect to login
      if (!window.location.pathname.endsWith('index.html') && window.location.pathname !== '/') {
        window.location.href = '/index.html';
      }
      throw new Error('Not authenticated');
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `Request failed with status ${response.status}`);
    }

    return data;
  } catch (err) {
    if (err.message !== 'Not authenticated') {
      console.error(`API Error [${endpoint}]:`, err);
    }
    throw err;
  }
}

// ── Convenience methods ────────────────────────────────────────────────────
const api = {
  get: (endpoint) => apiRequest(endpoint),

  post: (endpoint, body) => apiRequest(endpoint, {
    method: 'POST',
    body: JSON.stringify(body)
  }),

  put: (endpoint, body) => apiRequest(endpoint, {
    method: 'PUT',
    body: JSON.stringify(body)
  }),

  delete: (endpoint) => apiRequest(endpoint, {
    method: 'DELETE'
  })
};

// ── Auth helpers ───────────────────────────────────────────────────────────
async function checkAuth() {
  try {
    const data = await api.get('/me');
    return data.user;
  } catch {
    return null;
  }
}

async function logout() {
  try {
    await api.post('/logout');
  } finally {
    window.location.href = '/index.html';
  }
}

// ── Toast notifications ────────────────────────────────────────────────────
function showToast(message, type = 'success') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = {
    success: '✓',
    error: '✕',
    info: 'ℹ'
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${icons[type] || ''}</span> ${message}`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

// ── Format helpers ─────────────────────────────────────────────────────────
function formatCurrency(amount) {
  return '₹' + parseFloat(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getStatusBadge(status) {
  const classes = {
    paid: 'badge-paid',
    partial: 'badge-partial',
    pending: 'badge-pending',
    voided: 'badge-voided'
  };
  return `<span class="badge ${classes[status] || ''}">${status}</span>`;
}

// ── Date helpers ───────────────────────────────────────────────────────────
function getToday() {
  return new Date().toISOString().split('T')[0];
}

function getMonthStart() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

// ── Sidebar active link ────────────────────────────────────────────────────
function initSidebar(user) {
  // Set user info
  const nameEl = document.querySelector('.user-info .name');
  const roleEl = document.querySelector('.user-info .role');
  const avatarEl = document.querySelector('.user-avatar');

  if (nameEl) nameEl.textContent = user.name;
  if (roleEl) roleEl.textContent = user.role;
  if (avatarEl) avatarEl.textContent = user.name.charAt(0).toUpperCase();

  // Hide admin link for non-admin users
  if (user.role !== 'admin') {
    const adminLinks = document.querySelectorAll('.admin-only');
    adminLinks.forEach(el => el.style.display = 'none');
  }

  // Set active nav link
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href && href.includes(currentPage)) {
      link.classList.add('active');
    }
  });

  // Mobile menu
  const menuBtn = document.querySelector('.mobile-menu-btn');
  const sidebar = document.querySelector('.sidebar');
  if (menuBtn && sidebar) {
    menuBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });
  }

  // Logout button
  const logoutBtn = document.querySelector('.btn-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logout);
  }
}

// ── Debounce utility ───────────────────────────────────────────────────────
function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}
