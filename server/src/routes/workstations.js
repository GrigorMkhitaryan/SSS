import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get all workstations
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM workstations WHERE is_active = true ORDER BY code');
    res.json({ data: result.rows, error: null });
  } catch (error) {
    console.error('Error getting workstations:', error);
    res.status(500).json({ data: null, error: 'Failed to get workstations' });
  }
});

// Create workstation
router.post('/', async (req, res) => {
  try {
    const { code, type, floor, zone } = req.body;
    const result = await pool.query(
      'INSERT INTO workstations (code, type, floor, zone) VALUES ($1, $2, $3, $4) RETURNING *',
      [code, type, floor, zone]
    );
    res.status(201).json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Error creating workstation:', error);
    res.status(500).json({ data: null, error: 'Failed to create workstation' });
  }
});

// Get assignment status for a workstation
router.get('/assignment-status/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT
        w.id,
        w.code,
        w.assigned_employee_id,
        e.name as employee_name,
        e.surname as employee_surname,
        e.email as employee_email,
        CASE WHEN w.assigned_employee_id IS NOT NULL THEN true ELSE false END as is_assigned
       FROM workstations w
       LEFT JOIN employees e ON e.id = w.assigned_employee_id
       WHERE w.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ data: null, error: 'Workstation not found' });
    }

    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Error getting assignment status:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Assign workstation
router.post('/assign', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { workstation_id, employee_id } = req.body;

    await client.query('BEGIN');

    // Update workstation
    await client.query(
      'UPDATE workstations SET assigned_employee_id = $1, updated_at = now() WHERE id = $2',
      [employee_id, workstation_id]
    );

    // Update employee
    await client.query(
      'UPDATE employees SET workstation_id = $1, updated_at = now() WHERE id = $2',
      [workstation_id, employee_id]
    );

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error assigning workstation:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

// Unassign workstation
router.post('/unassign', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { workstation_id } = req.body;

    await client.query('BEGIN');

    // Get current assignment
    const workstationResult = await client.query(
      'SELECT assigned_employee_id FROM workstations WHERE id = $1',
      [workstation_id]
    );

    const employeeId = workstationResult.rows[0]?.assigned_employee_id;

    // Update workstation
    await client.query(
      'UPDATE workstations SET assigned_employee_id = NULL, updated_at = now() WHERE id = $1',
      [workstation_id]
    );

    // Update employee if assigned
    if (employeeId) {
      await client.query(
        'UPDATE employees SET workstation_id = NULL, updated_at = now() WHERE id = $1',
        [employeeId]
      );
    }

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error unassigning workstation:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

export default router;
