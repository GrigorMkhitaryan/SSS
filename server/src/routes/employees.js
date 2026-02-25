import express from 'express';
import { pool } from '../config/database.js';

const router = express.Router();

// Get all employees
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM employees WHERE status = $1 ORDER BY name, surname', ['active']);
    res.json({ data: result.rows, error: null });
  } catch (error) {
    console.error('Get employees error:', error);
    res.status(500).json({ data: null, error: 'Failed to get employees' });
  }
});

// Get employee by ID
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ data: null, error: 'Employee not found' });
    }
    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Get employee error:', error);
    res.status(500).json({ data: null, error: 'Failed to get employee' });
  }
});

// Create employee
router.post('/', async (req, res) => {
  try {
    const { email, name, surname, position, department, directorate, company_name } = req.body;
    const result = await pool.query(
      `INSERT INTO employees (email, name, surname, position, department, directorate, company_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [email, name, surname, position, department, directorate, company_name]
    );
    res.status(201).json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Create employee error:', error);
    res.status(500).json({ data: null, error: 'Failed to create employee' });
  }
});

// Update employee
router.put('/:id', async (req, res) => {
  try {
    const { name, surname, position, department, phone_number } = req.body;
    const result = await pool.query(
      `UPDATE employees SET name = $1, surname = $2, position = $3, department = $4, phone_number = $5, updated_at = NOW()
       WHERE id = $6 RETURNING *`,
      [name, surname, position, department, phone_number, req.params.id]
    );
    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({ data: null, error: 'Failed to update employee' });
  }
});

// Delete employee
router.delete('/:id', async (req, res) => {
  try {
    await pool.query('UPDATE employees SET status = $1 WHERE id = $2', ['inactive', req.params.id]);
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    console.error('Delete employee error:', error);
    res.status(500).json({ data: null, error: 'Failed to delete employee' });
  }
});

export default router;
