import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get all buildings
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM buildings WHERE is_active = true ORDER BY name');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get buildings' });
  }
});

// Rename building with history
router.post('/rename', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { building_id, new_code, new_name, reason } = req.body;

    await client.query('BEGIN');

    // Get old building data
    const oldResult = await client.query(
      'SELECT code, name FROM buildings WHERE id = $1',
      [building_id]
    );

    if (oldResult.rows.length === 0) {
      throw new Error('Building not found');
    }

    const oldBuilding = oldResult.rows[0];

    // Update building
    await client.query(
      'UPDATE buildings SET code = $1, name = $2, updated_at = now() WHERE id = $3',
      [new_code, new_name, building_id]
    );

    // Record in rename history (if org_entities exists, otherwise skip)
    try {
      await client.query(
        `INSERT INTO rename_history (entity_id, entity_type, old_code, old_name, new_code, new_name, renamed_by, reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [building_id, 'building', oldBuilding.code, oldBuilding.name, new_code, new_name, req.user.id, reason]
      );
    } catch (e) {
      // Ignore if rename_history doesn't exist
      console.warn('Rename history not recorded:', e.message);
    }

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error renaming building:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

// Delete building
router.delete('/:id', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;

    await client.query('BEGIN');

    // Check if building has floors
    const floorsResult = await client.query(
      'SELECT COUNT(*) as count FROM floors WHERE building_id = $1',
      [id]
    );

    if (parseInt(floorsResult.rows[0].count) > 0) {
      throw new Error('Cannot delete building with existing floors. Delete floors first.');
    }

    // Soft delete
    await client.query(
      'UPDATE buildings SET is_active = false, updated_at = now() WHERE id = $1',
      [id]
    );

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting building:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

export default router;
