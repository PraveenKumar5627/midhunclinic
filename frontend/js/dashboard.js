// ═══════════════════════════════════════════════════════════════════════════
// Dashboard Analytics Logic
// ═══════════════════════════════════════════════════════════════════════════

(async function () {
  // ── Auth check ─────────────────────────────────────────────────────────
  const user = await checkAuth();
  if (!user) return;
  initSidebar(user);

  // ── Set default dates ──────────────────────────────────────────────────
  document.getElementById('dashFrom').value = getMonthStart();
  document.getElementById('dashTo').value = getToday();

  // ── Chart instances (for destroying before re-render) ────────────────
  let trendChartInstance = null;
  let scanChartInstance = null;
  let paymentChartInstance = null;

  // ── Theme colors for charts ────────────────────────────────────────────
  const colors = {
    primary: '#00d4aa',
    secondary: '#0ea5e9',
    tertiary: '#8b5cf6',
    warm: '#f59e0b',
    danger: '#ef4444',
    grid: 'rgba(255, 255, 255, 0.05)',
    text: '#94a3b8'
  };

  const chartDefaults = {
    color: colors.text,
    font: { family: "'Inter', sans-serif" }
  };
  
  Chart.defaults.color = chartDefaults.color;
  Chart.defaults.font = chartDefaults.font;

  // ── Load Dashboard Data ────────────────────────────────────────────────
  async function loadDashboard() {
    const from = document.getElementById('dashFrom').value;
    const to = document.getElementById('dashTo').value;
    const qs = `?from=${from}&to=${to}`;

    try {
      // Show loading states
      document.getElementById('kpiTodayRevenue').textContent = '...';
      document.getElementById('kpiMonthRevenue').textContent = '...';
      document.getElementById('kpiOutstanding').textContent = '...';
      document.getElementById('kpiTodayCount').textContent = '...';

      // Fetch all data in parallel
      const [summary, trend, byScanType, byDoctor, byPaymentMode] = await Promise.all([
        api.get(`/dashboard/summary${qs}`),
        api.get(`/dashboard/trend${qs}`),
        api.get(`/dashboard/by-scan-type${qs}`),
        api.get(`/dashboard/by-doctor${qs}`),
        api.get(`/dashboard/by-payment-mode${qs}`)
      ]);

      renderKPIs(summary);
      renderTrendChart(trend);
      renderScanChart(byScanType);
      renderPaymentChart(byPaymentMode);
      renderDoctorTable(byDoctor);

    } catch (err) {
      console.error('Failed to load dashboard:', err);
      showToast('Failed to load analytics data', 'error');
    }
  }

  // ── Render KPIs ────────────────────────────────────────────────────────
  function renderKPIs(data) {
    document.getElementById('kpiTodayRevenue').textContent = formatCurrency(data.today_revenue);
    document.getElementById('kpiTodayEntries').textContent = `${data.today_entries} entries today`;
    
    document.getElementById('kpiMonthRevenue').textContent = formatCurrency(data.month_revenue);
    
    document.getElementById('kpiOutstanding').textContent = formatCurrency(data.outstanding);
    document.getElementById('kpiPendingCount').textContent = `${data.pending_count} pending payments`;
    
    document.getElementById('kpiTodayCount').textContent = data.today_entries;
  }

  // ── Render Trend Chart ─────────────────────────────────────────────────
  function renderTrendChart(data) {
    const ctx = document.getElementById('trendChart').getContext('2d');
    if (trendChartInstance) trendChartInstance.destroy();

    if (data.length === 0) return; // Handle empty gracefully

    const labels = data.map(d => formatDate(d.date).replace(/ 20\d\d$/, '')); // Hide year for brevity
    const values = data.map(d => d.revenue);

    const gradient = ctx.createLinearGradient(0, 0, 0, 350);
    gradient.addColorStop(0, 'rgba(0, 212, 170, 0.5)');
    gradient.addColorStop(1, 'rgba(0, 212, 170, 0.0)');

    trendChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Daily Revenue',
          data: values,
          borderColor: colors.primary,
          backgroundColor: gradient,
          borderWidth: 3,
          pointBackgroundColor: colors.primary,
          pointBorderColor: '#0a0e1a',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
          fill: true,
          tension: 0.4 // Smooth curve
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` Revenue: ${formatCurrency(ctx.raw)}`
            }
          }
        },
        scales: {
          x: {
            grid: { color: colors.grid, drawBorder: false }
          },
          y: {
            grid: { color: colors.grid, drawBorder: false },
            ticks: {
              callback: (val) => '₹' + (val / 1000) + 'k'
            },
            beginAtZero: true
          }
        }
      }
    });
  }

  // ── Render Scan Type Chart ─────────────────────────────────────────────
  function renderScanChart(data) {
    const ctx = document.getElementById('scanChart').getContext('2d');
    if (scanChartInstance) scanChartInstance.destroy();

    // Group by category if there are too many individual scans
    const categoryTotals = {};
    data.forEach(d => {
      const cat = d.category || 'Other';
      categoryTotals[cat] = (categoryTotals[cat] || 0) + parseFloat(d.revenue);
    });

    const labels = Object.keys(categoryTotals);
    const values = Object.values(categoryTotals);

    scanChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Revenue',
          data: values,
          backgroundColor: [
            'rgba(14, 165, 233, 0.8)',
            'rgba(0, 212, 170, 0.8)',
            'rgba(139, 92, 246, 0.8)',
            'rgba(245, 158, 11, 0.8)',
            'rgba(239, 68, 68, 0.8)'
          ],
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            grid: { color: colors.grid },
            ticks: { callback: (val) => '₹' + (val / 1000) + 'k' },
            beginAtZero: true
          }
        }
      }
    });
  }

  // ── Render Payment Mode Chart ──────────────────────────────────────────
  function renderPaymentChart(data) {
    const ctx = document.getElementById('paymentChart').getContext('2d');
    if (paymentChartInstance) paymentChartInstance.destroy();

    const labels = data.map(d => d.payment_mode);
    const values = data.map(d => d.revenue);

    paymentChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: values,
          backgroundColor: [
            colors.primary, // Cash
            colors.secondary, // Card
            colors.tertiary, // UPI
            colors.warm // Insurance
          ],
          borderWidth: 0,
          hoverOffset: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: {
            position: 'right',
            labels: { padding: 20, usePointStyle: true, boxWidth: 8 }
          }
        }
      }
    });
  }

  // ── Render Top Doctors Table ───────────────────────────────────────────
  function renderDoctorTable(data) {
    const tbody = document.getElementById('doctorTableBody');
    
    if (data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted">No referrals in this period</td></tr>`;
      return;
    }

    tbody.innerHTML = data.map((d, i) => `
      <tr>
        <td style="color: var(--text-muted);">#${i + 1}</td>
        <td style="color: var(--text-primary); font-weight: 500;">${d.doctor_name || 'Self / Direct Walk-in'}</td>
        <td>${d.referrals}</td>
        <td class="text-right text-success" style="font-weight: 600;">${formatCurrency(d.revenue)}</td>
      </tr>
    `).join('');
  }

  // ── Refresh listener ───────────────────────────────────────────────────
  document.getElementById('refreshDash').addEventListener('click', loadDashboard);

  // ── Initial load ───────────────────────────────────────────────────────
  loadDashboard();

})();
