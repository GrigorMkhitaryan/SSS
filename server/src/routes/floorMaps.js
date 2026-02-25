import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Save floor map
router.post('/save', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { floor_id, image_url, svg_data, width, height, zones, pins } = req.body;

    await client.query('BEGIN');

    // Insert or update floor map
    const mapResult = await client.query(
      `INSERT INTO floor_maps (floor_id, image_url, svg_data, width, height, is_active)
       VALUES ($1, $2, $3, $4, $5, true)
       ON CONFLICT (floor_id)
       DO UPDATE SET
         image_url = EXCLUDED.image_url,
         svg_data = EXCLUDED.svg_data,
         width = EXCLUDED.width,
         height = EXCLUDED.height,
         updated_at = now()
       RETURNING *`,
      [floor_id, image_url, svg_data, width, height]
    );

    const floorMap = mapResult.rows[0];

    // Delete existing zones and pins
    await client.query('DELETE FROM floor_zones WHERE floor_map_id = $1', [floorMap.id]);
    await client.query('DELETE FROM workstation_pins WHERE floor_map_id = $1', [floorMap.id]);

    // Insert zones if provided
    if (zones && zones.length > 0) {
      for (const zone of zones) {
        await client.query(
          `INSERT INTO floor_zones (floor_map_id, name, coordinates, color)
           VALUES ($1, $2, $3, $4)`,
          [floorMap.id, zone.name, JSON.stringify(zone.coordinates), zone.color]
        );
      }
    }

    // Insert pins if provided
    if (pins && pins.length > 0) {
      for (const pin of pins) {
        await client.query(
          `INSERT INTO workstation_pins (floor_map_id, workstation_id, x, y)
           VALUES ($1, $2, $3, $4)`,
          [floorMap.id, pin.workstation_id, pin.x, pin.y]
        );
      }
    }

    await client.query('COMMIT');
    res.json({ data: floorMap, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error saving floor map:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

// Save PDF map
router.post('/save-pdf', authenticateToken, async (req, res) => {
  try {
    const {
      building_id,
      floor_id,
      pdf_url,
      file_name,
      page_number,
      opacity,
      scale_factor,
      offset_x,
      offset_y,
      rotation
    } = req.body;

    const result = await pool.query(
      `INSERT INTO pdf_maps (
        building_id, floor_id, pdf_url, file_name, page_number,
        opacity, scale_factor, offset_x, offset_y, rotation
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (building_id, floor_id)
      DO UPDATE SET
        pdf_url = EXCLUDED.pdf_url,
        file_name = EXCLUDED.file_name,
        page_number = EXCLUDED.page_number,
        opacity = EXCLUDED.opacity,
        scale_factor = EXCLUDED.scale_factor,
        offset_x = EXCLUDED.offset_x,
        offset_y = EXCLUDED.offset_y,
        rotation = EXCLUDED.rotation,
        updated_at = now()
      RETURNING *`,
      [building_id, floor_id, pdf_url, file_name, page_number || 1, opacity || 0.5, scale_factor || 1.0, offset_x || 0, offset_y || 0, rotation || 0]
    );

    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Error saving PDF map:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Save workstation pin
router.post('/save-pin', authenticateToken, async (req, res) => {
  try {
    const { floor_map_id, workstation_id, x, y } = req.body;

    const result = await pool.query(
      `INSERT INTO workstation_pins (floor_map_id, workstation_id, x, y)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (floor_map_id, workstation_id)
       DO UPDATE SET
         x = EXCLUDED.x,
         y = EXCLUDED.y
       RETURNING *`,
      [floor_map_id, workstation_id, x, y]
    );

    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Error saving workstation pin:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Get floor map stats
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const { building_id, floor_id } = req.query;

    const result = await pool.query(
      `SELECT
        fm.id,
        fm.floor_id,
        COUNT(DISTINCT fz.id) as zone_count,
        COUNT(DISTINCT wp.id) as pin_count,
        COUNT(DISTINCT wp.workstation_id) as workstation_count
       FROM floor_maps fm
       LEFT JOIN floor_zones fz ON fz.floor_map_id = fm.id
       LEFT JOIN workstation_pins wp ON wp.floor_map_id = fm.id
       WHERE fm.floor_id = $1
       GROUP BY fm.id, fm.floor_id`,
      [floor_id]
    );

    res.json({ data: result.rows[0] || { zone_count: 0, pin_count: 0, workstation_count: 0 }, error: null });
  } catch (error) {
    console.error('Error getting floor map stats:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Delete floor map
router.delete('/:id', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;

    await client.query('BEGIN');

    // Delete related zones and pins (cascade should handle this, but being explicit)
    await client.query('DELETE FROM floor_zones WHERE floor_map_id = $1', [id]);
    await client.query('DELETE FROM workstation_pins WHERE floor_map_id = $1', [id]);

    // Delete the floor map
    await client.query('DELETE FROM floor_maps WHERE id = $1', [id]);

    await client.query('COMMIT');
    res.json({ data: { success: true }, error: null });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting floor map:', error);
    res.status(500).json({ data: null, error: error.message });
  } finally {
    client.release();
  }
});

// Delete PDF map
router.delete('/pdf/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query('DELETE FROM pdf_maps WHERE id = $1', [id]);

    res.json({ data: { success: true }, error: null });
  } catch (error) {
    console.error('Error deleting PDF map:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Save floor zone
router.post('/zones/save', authenticateToken, async (req, res) => {
  try {
    const { floor_map_id, name, coordinates, color, zone_type } = req.body;

    const result = await pool.query(
      `INSERT INTO floor_zones (floor_map_id, name, coordinates, color, zone_type)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (floor_map_id, name)
       DO UPDATE SET
         coordinates = EXCLUDED.coordinates,
         color = EXCLUDED.color,
         zone_type = EXCLUDED.zone_type
       RETURNING *`,
      [floor_map_id, name, JSON.stringify(coordinates), color, zone_type || 'general']
    );

    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Error saving floor zone:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Delete floor zone
router.delete('/zones/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query('DELETE FROM floor_zones WHERE id = $1', [id]);

    res.json({ data: { success: true }, error: null });
  } catch (error) {
    console.error('Error deleting floor zone:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Get zone utilization
router.get('/zones/utilization', authenticateToken, async (req, res) => {
  try {
    const { floor_map_id } = req.query;

    const result = await pool.query(
      `SELECT
        fz.id,
        fz.name,
        fz.zone_type,
        COUNT(DISTINCT wp.workstation_id) as total_workstations,
        COUNT(DISTINCT CASE WHEN w.assigned_employee_id IS NOT NULL THEN w.id END) as occupied_workstations,
        CASE
          WHEN COUNT(DISTINCT wp.workstation_id) > 0
          THEN ROUND((COUNT(DISTINCT CASE WHEN w.assigned_employee_id IS NOT NULL THEN w.id END)::numeric / COUNT(DISTINCT wp.workstation_id)::numeric) * 100, 2)
          ELSE 0
        END as utilization_percentage
       FROM floor_zones fz
       LEFT JOIN workstation_pins wp ON wp.floor_map_id = fz.floor_map_id
       LEFT JOIN workstations w ON w.id = wp.workstation_id
       WHERE fz.floor_map_id = $1
       GROUP BY fz.id, fz.name, fz.zone_type`,
      [floor_map_id]
    );

    res.json({ data: result.rows, error: null });
  } catch (error) {
    console.error('Error getting zone utilization:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Delete workstation pin
router.delete('/pins/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query('DELETE FROM workstation_pins WHERE id = $1', [id]);

    res.json({ data: { success: true }, error: null });
  } catch (error) {
    console.error('Error deleting workstation pin:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Cleanup orphaned pins
router.post('/pins/cleanup', authenticateToken, async (req, res) => {
  try {
    const { floor_map_id } = req.body;

    // Delete pins for workstations that no longer exist
    const result = await pool.query(
      `DELETE FROM workstation_pins
       WHERE floor_map_id = $1
       AND workstation_id NOT IN (SELECT id FROM workstations)
       RETURNING id`,
      [floor_map_id]
    );

    res.json({ data: { deleted_count: result.rowCount }, error: null });
  } catch (error) {
    console.error('Error cleaning up orphaned pins:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

export default router;
