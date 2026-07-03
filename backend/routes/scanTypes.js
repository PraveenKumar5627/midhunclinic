const router = require('express').Router();
const pool = require('../db');
const { requireAuth, requireAdmin } = require('./auth');

// ── GET /api/scan-types ────────────────────────────────────────────────────
router.get('/scan-types', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM scan_types ORDER BY category, name'
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Get scan types error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── POST /api/scan-types ───────────────────────────────────────────────────
router.post('/scan-types', requireAdmin, async (req, res) => {
  try {
    const { name, category, base_price } = req.body;
    if (!name || !base_price) {
      return res.status(400).json({ error: 'Name and base price are required' });
    }

    const result = await pool.query(
      `INSERT INTO scan_types (name, category, base_price)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name, category || null, base_price]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create scan type error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── PUT /api/scan-types/:id ────────────────────────────────────────────────
router.put('/scan-types/:id', requireAdmin, async (req, res) => {
  try {
    const { name, category, base_price } = req.body;
    const result = await pool.query(
      `UPDATE scan_types
       SET name = COALESCE($1, name),
           category = COALESCE($2, category),
           base_price = COALESCE($3, base_price)
       WHERE id = $4
       RETURNING *`,
      [name, category, base_price, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Scan type not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update scan type error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── DELETE /api/scan-types/:id ─────────────────────────────────────────────
router.delete('/scan-types/:id', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM scan_types WHERE id = $1 RETURNING id',
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Scan type not found' });
    }
    res.json({ message: 'Scan type deleted' });
  } catch (err) {
    console.error('Delete scan type error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
