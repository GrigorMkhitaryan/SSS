import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, transaction } from '../config/database.js';
import crypto from 'crypto';

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRY || '24h',
  });
};

// Register new user
export const register = async (req, res) => {
  try {
    const { email, password, name, surname, role = 'employee', ...metadata } = req.body;

    // Validate input
    if (!email || !password || !name || !surname) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check if user exists
    const existingUser = await query('SELECT id FROM auth_users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user in transaction
    const result = await transaction(async (client) => {
      // Insert into auth_users table
      const userResult = await client.query(
        `INSERT INTO auth_users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, NOW(), NOW(), NOW())
         RETURNING id, email`,
        [email, hashedPassword]
      );

      const userId = userResult.rows[0].id;

      // Insert into user_profiles
      await client.query(
        `INSERT INTO user_profiles (
          id, email, name, surname, role, department, directorate,
          company_name, position, status, is_active, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active', true, NOW(), NOW())`,
        [
          userId,
          email,
          name,
          surname,
          role,
          metadata.department || 'General',
          metadata.directorate || 'General',
          metadata.company_name || 'Company',
          metadata.position || 'Employee',
        ]
      );

      // Assign default role
      const roleResult = await client.query(
        'SELECT id FROM roles WHERE role_name = $1',
        [role]
      );

      if (roleResult.rows.length > 0) {
        await client.query(
          `INSERT INTO user_role_assignments (user_id, role_id, is_active, assigned_at)
           VALUES ($1, $2, true, NOW())`,
          [userId, roleResult.rows[0].id]
        );
      }

      return userResult.rows[0];
    });

    // Generate token
    const token = generateToken(result.id);

    res.status(201).json({
      user: { id: result.id, email: result.email },
      token,
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
};

// Login user
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    // Get user
    const result = await query(
      `SELECT u.id, u.email, u.encrypted_password, p.name, p.surname, p.role, p.is_active
       FROM auth_users u
       LEFT JOIN user_profiles p ON p.id = u.id
       WHERE u.email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];

    // Check if user is active
    if (!user.is_active) {
      return res.status(401).json({ error: 'Account is disabled' });
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.encrypted_password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login
    await query('UPDATE user_profiles SET last_login_at = NOW() WHERE id = $1', [user.id]);

    // Generate token
    const token = generateToken(user.id);

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        surname: user.surname,
        role: user.role,
      },
      token,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
};

// Get current user
export const getCurrentUser = async (req, res) => {
  try {
    const result = await query(
      `SELECT p.*,
        (SELECT json_agg(r.role_name)
         FROM user_role_assignments ura
         JOIN roles r ON r.id = ura.role_id
         WHERE ura.user_id = p.id AND ura.is_active = true
        ) as roles
       FROM user_profiles p
       WHERE p.id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
};

// Change password
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password required' });
    }

    // Get current user with password
    const result = await query(
      'SELECT encrypted_password FROM auth_users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, result.rows[0].encrypted_password);
    if (!isValid) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await query(
      'UPDATE auth_users SET encrypted_password = $1, updated_at = NOW() WHERE id = $2',
      [hashedPassword, req.user.id]
    );

    // Update user profile
    await query(
      'UPDATE user_profiles SET requires_password_change = false, updated_at = NOW() WHERE id = $1',
      [req.user.id]
    );

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
};

// Request password reset
export const requestPasswordReset = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email required' });
    }

    // Get user
    const result = await query('SELECT id FROM auth_users WHERE email = $1', [email]);

    if (result.rows.length === 0) {
      // Don't reveal that user doesn't exist
      return res.json({ message: 'If the email exists, a reset link will be sent' });
    }

    const userId = result.rows[0].id;

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Store token in database
    await query(
      `INSERT INTO password_reset_tokens (user_id, token, expires_at, created_at)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour', NOW())`,
      [userId, hashedToken]
    );

    // TODO: Send email with reset link containing resetToken
    // For now, just log it (in production, use email service)
    console.log(`Password reset token for ${email}: ${resetToken}`);

    res.json({ message: 'If the email exists, a reset link will be sent' });
  } catch (error) {
    console.error('Request password reset error:', error);
    res.status(500).json({ error: 'Failed to request password reset' });
  }
};

// Reset password with token
export const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({ error: 'Token and new password required' });
    }

    // Hash token
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    // Get token from database
    const result = await query(
      `SELECT user_id FROM password_reset_tokens
       WHERE token = $1 AND expires_at > NOW() AND used_at IS NULL`,
      [hashedToken]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired token' });
    }

    const userId = result.rows[0].user_id;

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password and mark token as used
    await transaction(async (client) => {
      await client.query(
        'UPDATE auth_users SET encrypted_password = $1, updated_at = NOW() WHERE id = $2',
        [hashedPassword, userId]
      );

      await client.query(
        'UPDATE password_reset_tokens SET used_at = NOW() WHERE token = $1',
        [hashedToken]
      );
    });

    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
};

// Logout (client-side token deletion, but we can log it)
export const logout = async (req, res) => {
  try {
    // Log activity
    await query(
      `INSERT INTO user_activity_log (user_id, activity_type, description, created_at)
       VALUES ($1, 'logout', 'User logged out', NOW())`,
      [req.user.id]
    );

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
};
