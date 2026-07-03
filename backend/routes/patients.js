const router = require('express').Router();
const pool = require('../db');
const { requireAuth } = require('./auth');

// ── GET /api/patients?search= ──────────────────────────────────────────────
router.get('/patients', requireAuth, async (req, res) => {
  try {
    const { search } = req.query;
    let query, params;

    if (search && search.trim()) {
      query = `
        SELECT id, name, age, gender, phone, address, created_at
        FROM patients
        WHERE name ILIKE $1 OR phone ILIKE $1
        ORDER BY name
        LIMIT 20
      `;
      params = [`%${search.trim()}%`];
    } else {
      query = `
        SELECT id, name, age, gender, phone, address, created_at
        FROM patients
        ORDER BY created_at DESC
        LIMIT 50
      `;
      params = [];
    }

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Get patients error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── POST /api/patients ─────────────────────────────────────────────────────
router.post('/patients', requireAuth, async (req, res) => {
  try {
    const { name, age, gender, phone, address } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Patient name is required' });
    }

    const result = await pool.query(
      `INSERT INTO patients (name, age, gender, phone, address)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, age || null, gender || null, phone || null, address || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create patient error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
