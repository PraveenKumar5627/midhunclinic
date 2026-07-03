const router = require('express').Router();
const pool = require('../db');
const { requireAuth, requireAdmin } = require('./auth');

// ── GET /api/doctors ───────────────────────────────────────────────────────
router.get('/doctors', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM doctors ORDER BY name'
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get doctors error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── POST /api/doctors ──────────────────────────────────────────────────────
router.post('/doctors', requireAdmin, async (req, res) => {
  try {
    const { name, hospital_affiliation, phone, commission_percent } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Doctor name is required' });
    }

    const result = await pool.query(
      `INSERT INTO doctors (name, hospital_affiliation, phone, commission_percent)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name, hospital_affiliation || null, phone || null, commission_percent || 0]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create doctor error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── PUT /api/doctors/:id ───────────────────────────────────────────────────
router.put('/doctors/:id', requireAdmin, async (req, res) => {
  try {
    const { name, hospital_affiliation, phone, commission_percent } = req.body;
    const result = await pool.query(
      `UPDATE doctors
       SET name = COALESCE($1, name),
           hospital_affiliation = COALESCE($2, hospital_affiliation),
           phone = COALESCE($3, phone),
           commission_percent = COALESCE($4, commission_percent)
       WHERE id = $5
       RETURNING *`,
      [name, hospital_affiliation, phone, commission_percent, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Doctor not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update doctor error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── DELETE /api/doctors/:id ────────────────────────────────────────────────
router.delete('/doctors/:id', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM doctors WHERE id = $1 RETURNING id',
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Doctor not found' });
    }
    res.json({ message: 'Doctor deleted' });
  } catch (err) {
    console.error('Delete doctor error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
