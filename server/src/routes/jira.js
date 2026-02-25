import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get JIRA ticket statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        COUNT(*) as total_tickets,
        COUNT(CASE WHEN status = 'To Do' THEN 1 END) as todo_count,
        COUNT(CASE WHEN status = 'In Progress' THEN 1 END) as in_progress_count,
        COUNT(CASE WHEN status = 'Done' THEN 1 END) as done_count,
        COUNT(CASE WHEN priority = 'High' THEN 1 END) as high_priority_count,
        COUNT(CASE WHEN priority = 'Medium' THEN 1 END) as medium_priority_count,
        COUNT(CASE WHEN priority = 'Low' THEN 1 END) as low_priority_count
       FROM jira_tickets`
    );

    res.json({ data: result.rows[0], error: null });
  } catch (error) {
    console.error('Error getting JIRA stats:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

// Get all JIRA tickets
router.get('/tickets', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM jira_tickets ORDER BY created_at DESC'
    );
    res.json({ data: result.rows, error: null });
  } catch (error) {
    console.error('Error getting JIRA tickets:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

export default router;
