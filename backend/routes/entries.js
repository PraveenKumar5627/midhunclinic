const router = require('express').Router();
const pool = require('../db');
const { requireAuth, requireAdmin } = require('./auth');

// ── GET /api/entries ───────────────────────────────────────────────────────
router.get('/entries', requireAuth, async (req, res) => {
  try {
    const { from, to, doctor_id, scan_type_id, payment_status, page = 1, limit = 50 } = req.query;
    const conditions = [];
    const params = [];
    let paramIdx = 1;

    if (from) {
      conditions.push(`e.entry_date >= $${paramIdx++}`);
      params.push(from);
    }
    if (to) {
      conditions.push(`e.entry_date <= $${paramIdx++}`);
      params.push(to);
    }
    if (doctor_id) {
      conditions.push(`e.doctor_id = $${paramIdx++}`);
      params.push(doctor_id);
    }
    if (scan_type_id) {
      conditions.push(`e.scan_type_id = $${paramIdx++}`);
      params.push(scan_type_id);
    }
    if (payment_status) {
      conditions.push(`e.payment_status = $${paramIdx++}`);
      params.push(payment_status);
    }

    // Exclude voided entries by default
    conditions.push(`e.payment_status != 'voided'`);

    const whereClause = conditions.length > 0
      ? 'WHERE ' + conditions.join(' AND ')
      : '';

    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Get total count
    const countResult = await pool.query(
      `SELECT COUNT(*) FROM entries e ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    // Get paginated results
    const result = await pool.query(
      `SELECT e.*,
              p.name AS patient_name, p.phone AS patient_phone,
              s.name AS scan_name, s.category AS scan_category,
              d.name AS doctor_name,
              u.name AS entered_by_name
       FROM entries e
       LEFT JOIN patients p ON e.patient_id = p.id
       LEFT JOIN scan_types s ON e.scan_type_id = s.id
       LEFT JOIN doctors d ON e.doctor_id = d.id
       LEFT JOIN users u ON e.entered_by = u.id
       ${whereClause}
       ORDER BY e.created_at DESC
       LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, parseInt(limit), offset]
    );

    res.json({
      entries: result.rows,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (err) {
    console.error('Get entries error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── POST /api/entries ──────────────────────────────────────────────────────
router.post('/entries', requireAuth, async (req, res) => {
  try {
    const {
      patient_id, scan_type_id, doctor_id,
      amount_charged, discount, amount_paid,
      payment_mode, payment_status, entry_date
    } = req.body;

    if (!patient_id || !scan_type_id || !amount_charged || !amount_paid || !payment_mode) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const result = await pool.query(
      `INSERT INTO entries
         (patient_id, scan_type_id, doctor_id, entered_by,
          amount_charged, discount, amount_paid,
          payment_mode, payment_status, entry_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        patient_id, scan_type_id, doctor_id || null, req.session.user.id,
        amount_charged, discount || 0, amount_paid,
        payment_mode, payment_status || 'paid', entry_date || new Date().toISOString().split('T')[0]
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create entry error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── PUT /api/entries/:id ───────────────────────────────────────────────────
router.put('/entries/:id', requireAdmin, async (req, res) => {
  try {
    const {
      patient_id, scan_type_id, doctor_id,
      amount_charged, discount, amount_paid,
      payment_mode, payment_status, entry_date
    } = req.body;

    const result = await pool.query(
      `UPDATE entries
       SET patient_id = COALESCE($1, patient_id),
           scan_type_id = COALESCE($2, scan_type_id),
           doctor_id = $3,
           amount_charged = COALESCE($4, amount_charged),
           discount = COALESCE($5, discount),
           amount_paid = COALESCE($6, amount_paid),
           payment_mode = COALESCE($7, payment_mode),
           payment_status = COALESCE($8, payment_status),
           entry_date = COALESCE($9, entry_date)
       WHERE id = $10
       RETURNING *`,
      [
        patient_id, scan_type_id, doctor_id,
        amount_charged, discount, amount_paid,
        payment_mode, payment_status, entry_date,
        req.params.id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Entry not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update entry error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── DELETE /api/entries/:id ────────────────────────────────────────────────
// Soft-delete: marks entry as voided
router.delete('/entries/:id', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE entries SET payment_status = 'voided' WHERE id = $1 RETURNING id`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Entry not found' });
    }
    res.json({ message: 'Entry voided' });
  } catch (err) {
    console.error('Void entry error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
