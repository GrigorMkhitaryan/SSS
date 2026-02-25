import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get audit logs
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get audit logs' });
  }
});

// Perform audit undo
router.post('/undo', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { audit_id } = req.body;

    await client.query('BEGIN');

    // Get audit entry
    const auditResult = await client.query(
      `SELECT * FROM audit_logs
       WHERE id = $1 AND is_undoable = true AND undo_status = 'available' AND undo_deadline > now()`,
      [audit_id]
    );

    if (auditResult.rows.length === 0) {
      throw new Error('Audit entry not found or cannot be undone');
    }

    const audit = auditResult.rows[0];

    // Perform undo based on action
    switch (audit.action) {
      case 'INSERT':
        // Delete the inserted record
        await client.query(
          `DELETE FROM ${audit.table_name} WHERE id = $1`,
          [audit.record_id]
        );
        break;

      case 'UPDATE':
        // Restore old values
        if (audit.old_values) {
          const columns = Object.keys(audit.old_values);
          const values = Object.values(audit.old_values);
          const setClause = columns.map((col, idx) => `${col} = $${idx + 1}`).join(', ');

          await client.query(
            `UPDATE ${audit.table_name} SET ${setClause} WHERE id = $${values.length + 1}`,
            [...values, audit.record_id]
          );
        }
        break;

      case 'DELETE':
        // Cannot truly undo a delete without the full record
        throw new Error('Delete operations cannot be undone');

      default:
        throw new Error(`Unknown action: ${audit.action}`);
    }

    // Mark as undone
    await client.query(
      `UPDATE audit_logs SET undo_status = 'undone', undone_at = now(), undone_by = $1 WHERE id = $2`,
      [req.user.id, audit_id]
    );

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error performing undo:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

export default router;
