const router = require('express').Router();
const pool = require('../db');
const { requireAuth } = require('./auth');

// ── GET /api/dashboard/summary ─────────────────────────────────────────────
router.get('/dashboard/summary', requireAuth, async (req, res) => {
  try {
    const { from, to } = req.query;
    const today = new Date().toISOString().split('T')[0];

    // Today's revenue
    const todayRev = await pool.query(
      `SELECT COALESCE(SUM(amount_paid), 0) AS revenue,
              COUNT(*) AS entries
       FROM entries
       WHERE entry_date = $1 AND payment_status != 'voided'`,
      [today]
    );

    // Date-range revenue (defaults to current month)
    const monthStart = from || `${today.slice(0, 7)}-01`;
    const monthEnd = to || today;

    const monthRev = await pool.query(
      `SELECT COALESCE(SUM(amount_paid), 0) AS revenue
       FROM entries
       WHERE entry_date BETWEEN $1 AND $2 AND payment_status != 'voided'`,
      [monthStart, monthEnd]
    );

    // Pending payments
    const pending = await pool.query(
      `SELECT COALESCE(SUM(amount_charged - discount - amount_paid), 0) AS outstanding,
              COUNT(*) AS count
       FROM entries
       WHERE payment_status IN ('pending', 'partial') AND payment_status != 'voided'`
    );

    res.json({
      today_revenue: parseFloat(todayRev.rows[0].revenue),
      today_entries: parseInt(todayRev.rows[0].entries),
      month_revenue: parseFloat(monthRev.rows[0].revenue),
      outstanding: parseFloat(pending.rows[0].outstanding),
      pending_count: parseInt(pending.rows[0].count)
    });
  } catch (err) {
    console.error('Dashboard summary error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── GET /api/dashboard/trend ───────────────────────────────────────────────
router.get('/dashboard/trend', requireAuth, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const from = req.query.from || `${today.slice(0, 7)}-01`;
    const to = req.query.to || today;

    const result = await pool.query(
      `SELECT entry_date::text AS date,
              COALESCE(SUM(amount_paid), 0) AS revenue,
              COUNT(*) AS entries
       FROM entries
       WHERE entry_date BETWEEN $1 AND $2 AND payment_status != 'voided'
       GROUP BY entry_date
       ORDER BY entry_date`,
      [from, to]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Dashboard trend error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── GET /api/dashboard/by-scan-type ────────────────────────────────────────
router.get('/dashboard/by-scan-type', requireAuth, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const from = req.query.from || `${today.slice(0, 7)}-01`;
    const to = req.query.to || today;

    const result = await pool.query(
      `SELECT s.category, s.name AS scan_name,
              COALESCE(SUM(e.amount_paid), 0) AS revenue,
              COUNT(*) AS count
       FROM entries e
       JOIN scan_types s ON e.scan_type_id = s.id
       WHERE e.entry_date BETWEEN $1 AND $2 AND e.payment_status != 'voided'
       GROUP BY s.category, s.name
       ORDER BY revenue DESC`,
      [from, to]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Dashboard by-scan-type error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── GET /api/dashboard/by-doctor ───────────────────────────────────────────
router.get('/dashboard/by-doctor', requireAuth, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const from = req.query.from || `${today.slice(0, 7)}-01`;
    const to = req.query.to || today;

    const result = await pool.query(
      `SELECT d.name AS doctor_name,
              COALESCE(SUM(e.amount_paid), 0) AS revenue,
              COUNT(*) AS referrals
       FROM entries e
       JOIN doctors d ON e.doctor_id = d.id
       WHERE e.entry_date BETWEEN $1 AND $2 AND e.payment_status != 'voided'
       GROUP BY d.name
       ORDER BY revenue DESC
       LIMIT 10`,
      [from, to]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Dashboard by-doctor error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── GET /api/dashboard/by-payment-mode ─────────────────────────────────────
router.get('/dashboard/by-payment-mode', requireAuth, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const from = req.query.from || `${today.slice(0, 7)}-01`;
    const to = req.query.to || today;

    const result = await pool.query(
      `SELECT payment_mode,
              COALESCE(SUM(amount_paid), 0) AS revenue,
              COUNT(*) AS count
       FROM entries
       WHERE entry_date BETWEEN $1 AND $2 AND payment_status != 'voided'
       GROUP BY payment_mode
       ORDER BY revenue DESC`,
      [from, to]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Dashboard by-payment-mode error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
