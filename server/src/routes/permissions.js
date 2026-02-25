import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Check if user has permission
router.post('/check', authenticateToken, async (req, res) => {
  try {
    const { user_id, permission_key } = req.body;

    // Get user's roles
    const rolesResult = await pool.query(
      `SELECT r.permissions
       FROM user_role_assignments ura
       JOIN roles r ON r.id = ura.role_id
       WHERE ura.user_id = $1 AND ura.is_active = true AND r.is_active = true`,
      [user_id || req.user.id]
    );

    // Collect all permissions
    const allPermissions = new Set();
    rolesResult.rows.forEach(row => {
      if (row.permissions) {
        row.permissions.forEach(p => allPermissions.add(p));
      }
    });

    // Check if user has the specific permission or wildcard
    const hasPermission = allPermissions.has('*') || allPermissions.has(permission_key);

    res.json({ data: hasPermission, error: null });
  } catch (error) {
    console.error('Error checking permission:', error);
    res.status(500).json({ data: false, error: error.message });
  }
});

// Get all permissions
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM permissions WHERE is_active = true ORDER BY category, display_name'
    );
    res.json({ data: result.rows, error: null });
  } catch (error) {
    console.error('Error getting permissions:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

export default router;
