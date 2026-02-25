import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get all floors
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM floors WHERE is_active = true ORDER BY building_id, floor_number');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get floors' });
  }
});

// Rename floor with history
router.post('/rename', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { floor_id, new_name, reason } = req.body;

    await client.query('BEGIN');

    // Get old floor data
    const oldResult = await client.query(
      'SELECT name, floor_number FROM floors WHERE id = $1',
      [floor_id]
    );

    if (oldResult.rows.length === 0) {
      throw new Error('Floor not found');
    }

    const oldFloor = oldResult.rows[0];

    // Update floor
    await client.query(
      'UPDATE floors SET name = $1, updated_at = now() WHERE id = $2',
      [new_name, floor_id]
    );

    // Record in rename history
    try {
      await client.query(
        `INSERT INTO rename_history (entity_id, entity_type, old_code, old_name, new_code, new_name, renamed_by, reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [floor_id, 'floor', oldFloor.floor_number.toString(), oldFloor.name, oldFloor.floor_number.toString(), new_name, req.user.id, reason]
      );
    } catch (e) {
      console.warn('Rename history not recorded:', e.message);
    }

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error renaming floor:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

// Delete floor
router.delete('/:id', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;

    await client.query('BEGIN');

    // Check if floor has floor maps
    const mapsResult = await client.query(
      'SELECT COUNT(*) as count FROM floor_maps WHERE floor_id = $1',
      [id]
    );

    if (parseInt(mapsResult.rows[0].count) > 0) {
      throw new Error('Cannot delete floor with existing floor maps. Delete maps first.');
    }

    // Soft delete
    await client.query(
      'UPDATE floors SET is_active = false, updated_at = now() WHERE id = $1',
      [id]
    );

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting floor:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

export default router;
