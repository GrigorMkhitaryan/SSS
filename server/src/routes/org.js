import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get all org entities
router.get('/entities', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM org_entities WHERE is_active = true ORDER BY entity_type, name');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get org entities' });
  }
});

// Rename org entity with history
router.post('/entities/rename', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { entity_id, new_code, new_name, reason } = req.body;

    await client.query('BEGIN');

    // Get old entity data
    const oldResult = await client.query(
      'SELECT code, name, entity_type FROM org_entities WHERE id = $1',
      [entity_id]
    );

    if (oldResult.rows.length === 0) {
      throw new Error('Organization entity not found');
    }

    const oldEntity = oldResult.rows[0];

    // Update entity
    await client.query(
      'UPDATE org_entities SET code = $1, name = $2, updated_at = now() WHERE id = $3',
      [new_code, new_name, entity_id]
    );

    // Record in rename history
    await client.query(
      `INSERT INTO rename_history (entity_id, entity_type, old_code, old_name, new_code, new_name, renamed_by, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [entity_id, oldEntity.entity_type, oldEntity.code, oldEntity.name, new_code, new_name, req.user.id, reason]
    );

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error renaming org entity:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

// Delete org entity
router.delete('/entities/:id', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;

    await client.query('BEGIN');

    // Check if entity has children
    const childrenResult = await client.query(
      'SELECT COUNT(*) as count FROM org_entities WHERE parent_id = $1',
      [id]
    );

    if (parseInt(childrenResult.rows[0].count) > 0) {
      throw new Error('Cannot delete organization entity with children. Delete children first.');
    }

    // Soft delete
    await client.query(
      'UPDATE org_entities SET is_active = false, updated_at = now() WHERE id = $1',
      [id]
    );

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting org entity:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

export default router;
