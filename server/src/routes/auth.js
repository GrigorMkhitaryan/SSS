import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRY = process.env.JWT_EXPIRY || '24h';

// Register
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, surname, role = 'employee' } = req.body;

    // Check if user exists
    const existingUser = await pool.query(
      'SELECT id FROM auth_users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const userResult = await pool.query(
      'INSERT INTO auth_users (email, encrypted_password) VALUES ($1, $2) RETURNING id, email',
      [email, hashedPassword]
    );

    const user = userResult.rows[0];

    // Create user profile
    await pool.query(
      `INSERT INTO user_profiles (id, email, name, surname, role)
       VALUES ($1, $2, $3, $4, $5)`,
      [user.id, email, name || '', surname || '', role]
    );

    // Generate token
    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
      expiresIn: JWT_EXPIRY,
    });

    res.status(201).json({
      user: { id: user.id, email: user.email },
      token,
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Get user
    const userResult = await pool.query(
      'SELECT * FROM auth_users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = userResult.rows[0];

    // Verify password
    const validPassword = await bcrypt.compare(password, user.encrypted_password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Get user profile
    const profileResult = await pool.query(
      'SELECT * FROM user_profiles WHERE id = $1',
      [user.id]
    );

    // Generate token
    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
      expiresIn: JWT_EXPIRY,
    });

    // Update last login
    await pool.query(
      'UPDATE user_profiles SET last_login_at = NOW() WHERE id = $1',
      [user.id]
    );

    res.json({
      user: {
        id: user.id,
        email: user.email,
        ...profileResult.rows[0],
      },
      token,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Logout
router.post('/logout', authenticateToken, async (req, res) => {
  res.json({ message: 'Logged out successfully' });
});

// Get current user
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const profileResult = await pool.query(
      'SELECT * FROM user_profiles WHERE id = $1',
      [req.user.userId]
    );

    if (profileResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(profileResult.rows[0]);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// Update current user
router.put('/me', authenticateToken, async (req, res) => {
  try {
    const { name, surname, phone_number, emergency_contact } = req.body;

    const result = await pool.query(
      `UPDATE user_profiles
       SET name = $1, surname = $2, phone_number = $3, emergency_contact = $4, updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [name, surname, phone_number, emergency_contact, req.user.userId]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Verify user created
router.post('/verify', authenticateToken, async (req, res) => {
  try {
    const { p_email } = req.body;

    const result = await pool.query(
      'SELECT id, email FROM auth_users WHERE email = $1',
      [p_email]
    );

    if (result.rows.length > 0) {
      res.json({ data: { exists: true, user: result.rows[0] }, error: null });
    } else {
      res.json({ data: { exists: false, user: null }, error: null });
    }
  } catch (error) {
    console.error('Verify user error:', error);
    res.status(500).json({ data: null, error: error.message });
  }
});

export default router;
