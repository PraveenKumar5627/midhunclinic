// ═══════════════════════════════════════════════════════════════════════════
// Entry Form Logic
// ═══════════════════════════════════════════════════════════════════════════

(async function () {
  // ── Auth check ─────────────────────────────────────────────────────────
  const user = await checkAuth();
  if (!user) return;
  initSidebar(user);

  // ── State ──────────────────────────────────────────────────────────────
  let selectedPatientId = null;

  // ── Set today's date ───────────────────────────────────────────────────
  document.getElementById('entryDate').value = getToday();

  // ── Load dropdowns ─────────────────────────────────────────────────────
  async function loadDropdowns() {
    try {
      const [scanTypes, doctors] = await Promise.all([
        api.get('/scan-types'),
        api.get('/doctors')
      ]);

      const scanSelect = document.getElementById('scanType');
      scanTypes.forEach(st => {
        const opt = document.createElement('option');
        opt.value = st.id;
        opt.textContent = `${st.name} (${st.category}) — ${formatCurrency(st.base_price)}`;
        opt.dataset.price = st.base_price;
        scanSelect.appendChild(opt);
      });

      const doctorSelect = document.getElementById('doctor');
      doctors.forEach(d => {
        const opt = document.createElement('option');
        opt.value = d.id;
        opt.textContent = d.name + (d.hospital_affiliation ? ` — ${d.hospital_affiliation}` : '');
        doctorSelect.appendChild(opt);
      });
    } catch (err) {
      showToast('Failed to load form data', 'error');
    }
  }

  await loadDropdowns();

  // ── Scan type auto-fill price ──────────────────────────────────────────
  document.getElementById('scanType').addEventListener('change', function () {
    const selected = this.options[this.selectedIndex];
    if (selected.dataset.price) {
      document.getElementById('amountCharged').value = selected.dataset.price;
      document.getElementById('amountPaid').value = selected.dataset.price;
      document.getElementById('discount').value = '0';
      updateSummary();
    }
  });

  // ── Patient search ─────────────────────────────────────────────────────
  const patientSearch = document.getElementById('patientSearch');
  const patientResults = document.getElementById('patientResults');

  const searchPatients = debounce(async function (query) {
    if (query.length < 2) {
      patientResults.classList.remove('active');
      return;
    }

    try {
      const patients = await api.get(`/patients?search=${encodeURIComponent(query)}`);
      if (patients.length === 0) {
        patientResults.innerHTML = '<div class="autocomplete-item" style="color: var(--text-muted);">No patients found — fill in details below to create new</div>';
      } else {
        patientResults.innerHTML = patients.map(p =>
          `<div class="autocomplete-item" data-patient='${JSON.stringify(p)}'>
            <strong>${p.name}</strong> ${p.age ? `· ${p.age}y` : ''} ${p.gender ? `· ${p.gender}` : ''}
            <br><small>${p.phone || 'No phone'}</small>
          </div>`
        ).join('');
      }
      patientResults.classList.add('active');
    } catch (err) {
      console.error('Patient search error:', err);
    }
  }, 300);

  patientSearch.addEventListener('input', (e) => {
    searchPatients(e.target.value.trim());
  });

  // Select patient from results
  patientResults.addEventListener('click', (e) => {
    const item = e.target.closest('.autocomplete-item');
    if (!item || !item.dataset.patient) return;

    const patient = JSON.parse(item.dataset.patient);
    selectedPatientId = patient.id;
    document.getElementById('patientId').value = patient.id;
    document.getElementById('patientName').value = patient.name;
    document.getElementById('patientAge').value = patient.age || '';
    document.getElementById('patientGender').value = patient.gender || '';
    document.getElementById('patientPhone').value = patient.phone || '';
    patientSearch.value = patient.name;
    patientResults.classList.remove('active');
    showToast(`Selected patient: ${patient.name}`, 'info');
  });

  // Close results on outside click
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.autocomplete-container')) {
      patientResults.classList.remove('active');
    }
  });

  // ── Payment mode chips ─────────────────────────────────────────────────
  function initChipGroup(groupId, hiddenId) {
    const group = document.getElementById(groupId);
    const hidden = document.getElementById(hiddenId);
    group.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      group.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      hidden.value = chip.dataset.value;
    });
  }

  initChipGroup('paymentModeGroup', 'paymentMode');
  initChipGroup('paymentStatusGroup', 'paymentStatus');

  // ── Amount summary auto-calc ───────────────────────────────────────────
  function updateSummary() {
    const charged = parseFloat(document.getElementById('amountCharged').value) || 0;
    const discount = parseFloat(document.getElementById('discount').value) || 0;
    const paid = parseFloat(document.getElementById('amountPaid').value) || 0;
    const balance = charged - discount - paid;

    document.getElementById('summaryCharged').textContent = formatCurrency(charged);
    document.getElementById('summaryDiscount').textContent = `- ${formatCurrency(discount)}`;
    document.getElementById('summaryPaid').textContent = formatCurrency(paid);
    document.getElementById('summaryBalance').textContent = formatCurrency(balance);
    document.getElementById('summaryBalance').style.color = balance > 0 ? 'var(--accent-danger)' : 'var(--accent-primary)';
  }

  ['amountCharged', 'discount', 'amountPaid'].forEach(id => {
    document.getElementById(id).addEventListener('input', updateSummary);
  });

  // ── Form submission ────────────────────────────────────────────────────
  const form = document.getElementById('entryForm');
  const saveBtn = document.getElementById('saveBtn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    try {
      let patientId = selectedPatientId || document.getElementById('patientId').value;

      // Create patient if new
      if (!patientId) {
        const patientName = document.getElementById('patientName').value.trim();
        if (!patientName) {
          showToast('Patient name is required', 'error');
          return;
        }

        const newPatient = await api.post('/patients', {
          name: patientName,
          age: document.getElementById('patientAge').value || null,
          gender: document.getElementById('patientGender').value || null,
          phone: document.getElementById('patientPhone').value || null
        });
        patientId = newPatient.id;
      }

      // Create entry
      const entry = {
        patient_id: parseInt(patientId),
        scan_type_id: parseInt(document.getElementById('scanType').value),
        doctor_id: document.getElementById('doctor').value ? parseInt(document.getElementById('doctor').value) : null,
        amount_charged: parseFloat(document.getElementById('amountCharged').value),
        discount: parseFloat(document.getElementById('discount').value) || 0,
        amount_paid: parseFloat(document.getElementById('amountPaid').value),
        payment_mode: document.getElementById('paymentMode').value,
        payment_status: document.getElementById('paymentStatus').value,
        entry_date: document.getElementById('entryDate').value
      };

      await api.post('/entries', entry);
      showToast('Entry saved successfully!', 'success');
      resetForm();
    } catch (err) {
      showToast(err.message || 'Failed to save entry', 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = '💾 Save Entry';
    }
  });

  // ── Reset form ─────────────────────────────────────────────────────────
  function resetForm() {
    form.reset();
    selectedPatientId = null;
    document.getElementById('patientId').value = '';
    document.getElementById('paymentMode').value = 'Cash';
    document.getElementById('paymentStatus').value = 'paid';
    document.getElementById('entryDate').value = getToday();

    // Reset chip groups
    document.querySelectorAll('.chip-group').forEach(group => {
      group.querySelectorAll('.chip').forEach((chip, i) => {
        chip.classList.toggle('active', i === 0);
      });
    });

    updateSummary();
  }

  document.getElementById('resetBtn').addEventListener('click', resetForm);
})();
