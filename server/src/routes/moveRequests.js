import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get all move requests
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM move_requests ORDER BY created_at DESC');
    res.json({ data: result.rows, error: null });
  } catch (error) {
    console.error('Error getting move requests:', error);
    res.status(500).json({ data: null, error: 'Failed to get move requests' });
  }
});

// Create move request
router.post('/create', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { title, description, requested_by, target_date, priority } = req.body;

    await client.query('BEGIN');

    const result = await client.query(
      `INSERT INTO move_requests (title, description, requested_by, target_date, priority, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')
       RETURNING *`,
      [title, description, requested_by || req.user.id, target_date, priority || 'medium']
    );

    await client.query('COMMIT');
    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating move request:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

// Add item to move request
router.post('/:id/add-item', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { employee_id, from_workstation_id, to_workstation_id, notes } = req.body;

    await client.query('BEGIN');

    const result = await client.query(
      `INSERT INTO move_request_items (move_request_id, employee_id, from_workstation_id, to_workstation_id, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [id, employee_id, from_workstation_id, to_workstation_id, notes]
    );

    await client.query('COMMIT');
    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error adding move request item:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

// Update move request status
router.put('/:id/status', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    const result = await pool.query(
      `UPDATE move_requests
       SET status = $1, updated_at = now()
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );

    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Error updating move request status:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Execute move request
router.post('/:id/execute', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;

    await client.query('BEGIN');

    // Get all items for this move request
    const itemsResult = await client.query(
      `SELECT * FROM move_request_items WHERE move_request_id = $1`,
      [id]
    );

    // Execute each move
    for (const item of itemsResult.rows) {
      // Unassign from old workstation if exists
      if (item.from_workstation_id) {
        await client.query(
          `UPDATE workstations
           SET assigned_employee_id = NULL, updated_at = now()
           WHERE id = $1`,
          [item.from_workstation_id]
        );
      }

      // Assign to new workstation if exists
      if (item.to_workstation_id) {
        await client.query(
          `UPDATE workstations
           SET assigned_employee_id = $1, updated_at = now()
           WHERE id = $2`,
          [item.employee_id, item.to_workstation_id]
        );
      }

      // Update employee's current workstation
      await client.query(
        `UPDATE employees
         SET workstation_id = $1, updated_at = now()
         WHERE id = $2`,
        [item.to_workstation_id, item.employee_id]
      );

      // Mark item as completed
      await client.query(
        `UPDATE move_request_items
         SET status = 'completed', completed_at = now()
         WHERE id = $1`,
        [item.id]
      );
    }

    // Update move request status
    await client.query(
      `UPDATE move_requests
       SET status = 'completed', completed_at = now(), updated_at = now()
       WHERE id = $1`,
      [id]
    );

    await client.query('COMMIT');
    res.json({ data: { success: true, items_moved: itemsResult.rows.length }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error executing move request:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

// Get move request statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        COUNT(*) as total_requests,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_count,
        COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_count,
        COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress_count,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_count,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_count
       FROM move_requests`
    );

    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Error getting move request stats:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Complete move (existing endpoint)
router.post('/complete', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { move_request_id } = req.body;

    await client.query('BEGIN');

    await client.query(
      `UPDATE move_requests SET status = 'completed', completed_at = now() WHERE id = $1`,
      [move_request_id]
    );

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error completing move:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

export default router;
