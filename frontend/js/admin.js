// ═══════════════════════════════════════════════════════════════════════════
// Admin Panel Logic
// ═══════════════════════════════════════════════════════════════════════════

(async function () {
  // ── Auth check (Admin Only) ────────────────────────────────────────────
  const user = await checkAuth();
  if (!user) return;
  
  if (user.role !== 'admin') {
    window.location.href = '/dashboard.html';
    return;
  }
  
  // Show body only after admin check passes
  document.body.style.display = 'block';
  initSidebar(user);

  // ── State ──────────────────────────────────────────────────────────────
  let scans = [];
  let doctors = [];
  
  const modal = document.getElementById('formModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');

  // ── Tab Switching ──────────────────────────────────────────────────────
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      
      const target = e.target;
      target.classList.add('active');
      document.getElementById(`tab-${target.dataset.tab}`).classList.add('active');
    });
  });

  // ── Load Data ──────────────────────────────────────────────────────────
  async function loadData() {
    try {
      [scans, doctors] = await Promise.all([
        api.get('/scan-types'),
        api.get('/doctors')
      ]);
      renderScans();
      renderDoctors();
    } catch (err) {
      showToast('Failed to load master data', 'error');
    }
  }

  // ── Render Scans ───────────────────────────────────────────────────────
  function renderScans() {
    const tbody = document.getElementById('scanTableBody');
    if (scans.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted">No scan types configured</td></tr>`;
      return;
    }

    tbody.innerHTML = scans.map(s => `
      <tr>
        <td style="color: var(--text-muted);">${s.category || '—'}</td>
        <td style="font-weight: 500;">${s.name}</td>
        <td>${formatCurrency(s.base_price)}</td>
        <td class="text-right">
          <div class="d-flex gap-1" style="justify-content: flex-end;">
            <button class="btn btn-secondary btn-sm edit-scan-btn" data-id="${s.id}">Edit</button>
            <button class="btn btn-danger btn-sm delete-scan-btn" data-id="${s.id}">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  // ── Render Doctors ─────────────────────────────────────────────────────
  function renderDoctors() {
    const tbody = document.getElementById('doctorTableBody');
    if (doctors.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted">No doctors configured</td></tr>`;
      return;
    }

    tbody.innerHTML = doctors.map(d => `
      <tr>
        <td style="font-weight: 500;">${d.name}</td>
        <td style="color: var(--text-muted);">${d.hospital_affiliation || '—'}</td>
        <td>${d.phone || '—'}</td>
        <td>${d.commission_percent > 0 ? d.commission_percent + '%' : '—'}</td>
        <td class="text-right">
          <div class="d-flex gap-1" style="justify-content: flex-end;">
            <button class="btn btn-secondary btn-sm edit-doc-btn" data-id="${d.id}">Edit</button>
            <button class="btn btn-danger btn-sm delete-doc-btn" data-id="${d.id}">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  // ── Form Modals ────────────────────────────────────────────────────────
  function openModal() {
    modal.classList.add('active');
  }

  function closeModal() {
    modal.classList.remove('active');
  }

  document.getElementById('closeFormModal').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  // ── Scan Type Actions ──────────────────────────────────────────────────
  document.getElementById('addScanBtn').addEventListener('click', () => {
    modalTitle.textContent = 'Add Scan Type';
    modalBody.innerHTML = `
      <form id="scanForm">
        <div class="form-group">
          <label>Category</label>
          <input type="text" id="scanCat" class="form-control" placeholder="e.g. MRI, CT, X-Ray" required>
        </div>
        <div class="form-group">
          <label>Name</label>
          <input type="text" id="scanName" class="form-control" placeholder="e.g. MRI Brain" required>
        </div>
        <div class="form-group">
          <label>Base Price (₹)</label>
          <input type="number" id="scanPrice" class="form-control" step="0.01" required>
        </div>
        <div class="form-actions" style="justify-content: flex-end;">
          <button type="submit" class="btn btn-primary">Save Scan Type</button>
        </div>
      </form>
    `;
    openModal();
    
    document.getElementById('scanForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.post('/scan-types', {
          category: document.getElementById('scanCat').value,
          name: document.getElementById('scanName').value,
          base_price: parseFloat(document.getElementById('scanPrice').value)
        });
        showToast('Scan type added', 'success');
        closeModal();
        loadData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  // Edit Scan
  document.getElementById('scanTableBody').addEventListener('click', (e) => {
    const editBtn = e.target.closest('.edit-scan-btn');
    const delBtn = e.target.closest('.delete-scan-btn');
    
    if (editBtn) {
      const id = parseInt(editBtn.dataset.id);
      const scan = scans.find(s => s.id === id);
      
      modalTitle.textContent = 'Edit Scan Type';
      modalBody.innerHTML = `
        <form id="scanForm">
          <div class="form-group">
            <label>Category</label>
            <input type="text" id="scanCat" class="form-control" value="${scan.category || ''}" required>
          </div>
          <div class="form-group">
            <label>Name</label>
            <input type="text" id="scanName" class="form-control" value="${scan.name}" required>
          </div>
          <div class="form-group">
            <label>Base Price (₹)</label>
            <input type="number" id="scanPrice" class="form-control" step="0.01" value="${scan.base_price}" required>
          </div>
          <div class="form-actions" style="justify-content: flex-end;">
            <button type="submit" class="btn btn-primary">Update Scan Type</button>
          </div>
        </form>
      `;
      openModal();
      
      document.getElementById('scanForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api.put(`/scan-types/${id}`, {
            category: document.getElementById('scanCat').value,
            name: document.getElementById('scanName').value,
            base_price: parseFloat(document.getElementById('scanPrice').value)
          });
          showToast('Scan type updated', 'success');
          closeModal();
          loadData();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
    
    if (delBtn) {
      if (confirm('Delete this scan type? Note: You cannot delete scan types that have existing entries.')) {
        api.delete(`/scan-types/${delBtn.dataset.id}`)
           .then(() => {
             showToast('Scan type deleted', 'info');
             loadData();
           })
           .catch(err => showToast(err.message, 'error'));
      }
    }
  });

  // ── Doctor Actions ─────────────────────────────────────────────────────
  document.getElementById('addDoctorBtn').addEventListener('click', () => {
    modalTitle.textContent = 'Add Referring Doctor';
    modalBody.innerHTML = `
      <form id="docForm">
        <div class="form-group">
          <label>Name</label>
          <input type="text" id="docName" class="form-control" placeholder="Dr. Name" required>
        </div>
        <div class="form-group">
          <label>Hospital / Clinic</label>
          <input type="text" id="docHosp" class="form-control">
        </div>
        <div class="form-group">
          <label>Phone Number</label>
          <input type="text" id="docPhone" class="form-control">
        </div>
        <div class="form-group">
          <label>Commission (%)</label>
          <input type="number" id="docComm" class="form-control" step="0.1" value="0" min="0" max="100">
        </div>
        <div class="form-actions" style="justify-content: flex-end;">
          <button type="submit" class="btn btn-primary">Save Doctor</button>
        </div>
      </form>
    `;
    openModal();
    
    document.getElementById('docForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.post('/doctors', {
          name: document.getElementById('docName').value,
          hospital_affiliation: document.getElementById('docHosp').value,
          phone: document.getElementById('docPhone').value,
          commission_percent: parseFloat(document.getElementById('docComm').value)
        });
        showToast('Doctor added', 'success');
        closeModal();
        loadData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  // Edit Doctor
  document.getElementById('doctorTableBody').addEventListener('click', (e) => {
    const editBtn = e.target.closest('.edit-doc-btn');
    const delBtn = e.target.closest('.delete-doc-btn');
    
    if (editBtn) {
      const id = parseInt(editBtn.dataset.id);
      const doc = doctors.find(d => d.id === id);
      
      modalTitle.textContent = 'Edit Doctor';
      modalBody.innerHTML = `
        <form id="docForm">
          <div class="form-group">
            <label>Name</label>
            <input type="text" id="docName" class="form-control" value="${doc.name}" required>
          </div>
          <div class="form-group">
            <label>Hospital / Clinic</label>
            <input type="text" id="docHosp" class="form-control" value="${doc.hospital_affiliation || ''}">
          </div>
          <div class="form-group">
            <label>Phone Number</label>
            <input type="text" id="docPhone" class="form-control" value="${doc.phone || ''}">
          </div>
          <div class="form-group">
            <label>Commission (%)</label>
            <input type="number" id="docComm" class="form-control" step="0.1" value="${doc.commission_percent}" min="0" max="100">
          </div>
          <div class="form-actions" style="justify-content: flex-end;">
            <button type="submit" class="btn btn-primary">Update Doctor</button>
          </div>
        </form>
      `;
      openModal();
      
      document.getElementById('docForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api.put(`/doctors/${id}`, {
            name: document.getElementById('docName').value,
            hospital_affiliation: document.getElementById('docHosp').value,
            phone: document.getElementById('docPhone').value,
            commission_percent: parseFloat(document.getElementById('docComm').value)
          });
          showToast('Doctor updated', 'success');
          closeModal();
          loadData();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
    
    if (delBtn) {
      if (confirm('Delete this doctor? Note: You cannot delete doctors that have existing entries.')) {
        api.delete(`/doctors/${delBtn.dataset.id}`)
           .then(() => {
             showToast('Doctor deleted', 'info');
             loadData();
           })
           .catch(err => showToast(err.message, 'error'));
      }
    }
  });

  // ── Initial load ───────────────────────────────────────────────────────
  loadData();

})();
