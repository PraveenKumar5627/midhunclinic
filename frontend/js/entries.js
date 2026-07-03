// ═══════════════════════════════════════════════════════════════════════════
// Entries List Logic
// ═══════════════════════════════════════════════════════════════════════════

(async function () {
  // ── Auth check ─────────────────────────────────────────────────────────
  const user = await checkAuth();
  if (!user) return;
  initSidebar(user);

  // ── State ──────────────────────────────────────────────────────────────
  let currentPage = 1;
  const limit = 25;

  // ── Set default dates ──────────────────────────────────────────────────
  document.getElementById('filterFrom').value = getMonthStart();
  document.getElementById('filterTo').value = getToday();

  // ── Load filter dropdowns ──────────────────────────────────────────────
  async function loadFilters() {
    try {
      const [doctors, scanTypes] = await Promise.all([
        api.get('/doctors'),
        api.get('/scan-types')
      ]);

      const doctorSelect = document.getElementById('filterDoctor');
      doctors.forEach(d => {
        const opt = document.createElement('option');
        opt.value = d.id;
        opt.textContent = d.name;
        doctorSelect.appendChild(opt);
      });

      const scanSelect = document.getElementById('filterScanType');
      scanTypes.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.textContent = `${s.name} (${s.category})`;
        scanSelect.appendChild(opt);
      });
    } catch (err) {
      console.error('Failed to load filters:', err);
    }
  }

  await loadFilters();

  // ── Load entries ───────────────────────────────────────────────────────
  async function loadEntries(page = 1) {
    const tbody = document.getElementById('entriesBody');
    tbody.innerHTML = `<tr><td colspan="11" class="text-center" style="padding:2rem;"><div class="spinner"></div></td></tr>`;

    try {
      const params = new URLSearchParams();
      params.set('page', page);
      params.set('limit', limit);

      const from = document.getElementById('filterFrom').value;
      const to = document.getElementById('filterTo').value;
      const doctor = document.getElementById('filterDoctor').value;
      const scanType = document.getElementById('filterScanType').value;
      const status = document.getElementById('filterStatus').value;

      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (doctor) params.set('doctor_id', doctor);
      if (scanType) params.set('scan_type_id', scanType);
      if (status) params.set('payment_status', status);

      const data = await api.get(`/entries?${params.toString()}`);

      if (data.entries.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="11">
              <div class="empty-state">
                <div class="icon">📋</div>
                <p>No entries found for the selected filters</p>
              </div>
            </td>
          </tr>`;
        document.getElementById('pagination').innerHTML = '';
        return;
      }

      tbody.innerHTML = data.entries.map((entry, i) => `
        <tr data-entry='${JSON.stringify(entry)}'>
          <td style="color: var(--text-muted); font-size: 0.8rem;">${(page - 1) * limit + i + 1}</td>
          <td>${formatDate(entry.entry_date)}</td>
          <td>
            <strong style="color: var(--text-primary);">${entry.patient_name || '—'}</strong>
            <br><small class="text-muted">${entry.patient_phone || ''}</small>
          </td>
          <td>${entry.scan_name || '—'}<br><small class="text-muted">${entry.scan_category || ''}</small></td>
          <td>${entry.doctor_name || '<span class="text-muted">Self</span>'}</td>
          <td class="text-right">${formatCurrency(entry.amount_charged)}</td>
          <td class="text-right">${entry.discount > 0 ? formatCurrency(entry.discount) : '—'}</td>
          <td class="text-right" style="color: var(--accent-success); font-weight: 600;">${formatCurrency(entry.amount_paid)}</td>
          <td>${entry.payment_mode}</td>
          <td>${getStatusBadge(entry.payment_status)}</td>
          <td class="admin-only">
            ${user.role === 'admin' ? `
              <div class="d-flex gap-1">
                <button class="btn btn-secondary btn-sm edit-btn" data-id="${entry.id}">Edit</button>
                <button class="btn btn-danger btn-sm void-btn" data-id="${entry.id}">Void</button>
              </div>
            ` : ''}
          </td>
        </tr>
      `).join('');

      // Pagination
      renderPagination(data.page, data.totalPages, data.total);
      currentPage = page;
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="11" class="text-center text-danger" style="padding:2rem;">Failed to load entries</td></tr>`;
    }
  }

  // ── Render pagination ──────────────────────────────────────────────────
  function renderPagination(page, totalPages, total) {
    const container = document.getElementById('pagination');
    if (totalPages <= 1) {
      container.innerHTML = `<span class="page-info">${total} entries</span>`;
      return;
    }

    let html = `<button ${page === 1 ? 'disabled' : ''} data-page="${page - 1}">← Prev</button>`;

    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);

    for (let i = start; i <= end; i++) {
      html += `<button class="${i === page ? 'active' : ''}" data-page="${i}">${i}</button>`;
    }

    html += `<button ${page === totalPages ? 'disabled' : ''} data-page="${page + 1}">Next →</button>`;
    html += `<span class="page-info">${total} entries</span>`;

    container.innerHTML = html;
  }

  // ── Event listeners ────────────────────────────────────────────────────

  // Filters
  document.getElementById('applyFilters').addEventListener('click', () => loadEntries(1));

  // Pagination clicks
  document.getElementById('pagination').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-page]');
    if (btn && !btn.disabled) {
      loadEntries(parseInt(btn.dataset.page));
    }
  });

  // Edit button
  document.getElementById('entriesBody').addEventListener('click', (e) => {
    const editBtn = e.target.closest('.edit-btn');
    const voidBtn = e.target.closest('.void-btn');

    if (editBtn) {
      const row = editBtn.closest('tr');
      const entry = JSON.parse(row.dataset.entry);
      openEditModal(entry);
    }

    if (voidBtn) {
      const id = voidBtn.dataset.id;
      if (confirm('Are you sure you want to void this entry? This cannot be undone.')) {
        voidEntry(id);
      }
    }
  });

  // ── Edit Modal ─────────────────────────────────────────────────────────
  const editModal = document.getElementById('editModal');

  function openEditModal(entry) {
    document.getElementById('editEntryId').value = entry.id;
    document.getElementById('editAmountCharged').value = entry.amount_charged;
    document.getElementById('editDiscount').value = entry.discount;
    document.getElementById('editAmountPaid').value = entry.amount_paid;
    document.getElementById('editPaymentMode').value = entry.payment_mode;
    document.getElementById('editPaymentStatus').value = entry.payment_status;
    editModal.classList.add('active');
  }

  function closeEditModal() {
    editModal.classList.remove('active');
  }

  document.getElementById('closeEditModal').addEventListener('click', closeEditModal);
  document.getElementById('cancelEdit').addEventListener('click', closeEditModal);

  editModal.addEventListener('click', (e) => {
    if (e.target === editModal) closeEditModal();
  });

  // Save edit
  document.getElementById('saveEdit').addEventListener('click', async () => {
    const id = document.getElementById('editEntryId').value;
    try {
      await api.put(`/entries/${id}`, {
        amount_charged: parseFloat(document.getElementById('editAmountCharged').value),
        discount: parseFloat(document.getElementById('editDiscount').value),
        amount_paid: parseFloat(document.getElementById('editAmountPaid').value),
        payment_mode: document.getElementById('editPaymentMode').value,
        payment_status: document.getElementById('editPaymentStatus').value
      });
      showToast('Entry updated successfully', 'success');
      closeEditModal();
      loadEntries(currentPage);
    } catch (err) {
      showToast(err.message || 'Failed to update entry', 'error');
    }
  });

  // ── Void entry ─────────────────────────────────────────────────────────
  async function voidEntry(id) {
    try {
      await api.delete(`/entries/${id}`);
      showToast('Entry voided', 'info');
      loadEntries(currentPage);
    } catch (err) {
      showToast(err.message || 'Failed to void entry', 'error');
    }
  }

  // ── Initial load ───────────────────────────────────────────────────────
  loadEntries(1);
})();
