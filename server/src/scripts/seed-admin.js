import bcrypt from 'bcryptjs';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function seedAdmin() {
  try {
    console.log('🌱 Seeding admin user...');

    const email = 'admin@dgspace.com';
    const password = 'Admin123!';
    const hashedPassword = await bcrypt.hash(password, 10);

    await pool.query('BEGIN');

    const userCheck = await pool.query(
      'SELECT id FROM auth_users WHERE email = $1',
      [email]
    );

    if (userCheck.rows.length > 0) {
      console.log('⚠️  Admin user already exists');
      await pool.query('ROLLBACK');
      return;
    }

    const userResult = await pool.query(
      'INSERT INTO auth_users (email, encrypted_password) VALUES ($1, $2) RETURNING id',
      [email, hashedPassword]
    );

    const userId = userResult.rows[0].id;

    await pool.query(
      `INSERT INTO user_profiles (id, email, name, surname, role, department, status, requires_password_change)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [userId, email, 'System', 'Admin', 'system-admin', 'IT', 'active', true]
    );

    await pool.query('COMMIT');

    console.log('\n✅ Admin user created successfully!\n');
    console.log('📧 Email:    ', email);
    console.log('🔑 Password: ', password);
    console.log('\n⚠️  IMPORTANT: Change this password immediately after first login!\n');

  } catch (error) {
    await pool.query('ROLLBACK');
    console.error('❌ Error seeding admin:', error.message);
    throw error;
  } finally {
    await pool.end();
  }
}

seedAdmin().catch(console.error);
