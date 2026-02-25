import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function verifyMigration() {
  try {
    console.log('🔍 Verifying database migration...\n');

    const checks = [];

    console.log('1. Checking database connection...');
    const versionResult = await pool.query('SELECT version()');
    const version = versionResult.rows[0].version;
    console.log(`   ✅ Connected to: ${version.split(' ').slice(0, 2).join(' ')}\n`);

    console.log('2. Checking extensions...');
    const extResult = await pool.query(
      "SELECT extname FROM pg_extension WHERE extname IN ('uuid-ossp', 'pgcrypto')"
    );
    if (extResult.rows.length === 2) {
      console.log('   ✅ Required extensions installed\n');
    } else {
      console.log('   ❌ Missing extensions:', ['uuid-ossp', 'pgcrypto'].filter(
        e => !extResult.rows.find(r => r.extname === e)
      ));
      checks.push('extensions');
    }

    console.log('3. Checking core tables...');
    const requiredTables = [
      'auth_users', 'user_profiles', 'roles',
      'employees', 'workstations', 'buildings', 'floors',
      'move_requests', 'floor_maps', 'audit_logs'
    ];

    const tableResult = await pool.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = ANY($1)`,
      [requiredTables]
    );

    const foundTables = tableResult.rows.map(r => r.table_name);
    const missingTables = requiredTables.filter(t => !foundTables.includes(t));

    if (missingTables.length === 0) {
      console.log(`   ✅ All ${requiredTables.length} core tables exist\n`);
    } else {
      console.log('   ❌ Missing tables:', missingTables);
      checks.push('tables');
    }

    console.log('4. Checking functions...');
    const funcResult = await pool.query(
      `SELECT proname FROM pg_proc
       WHERE proname IN (
         'assign_workstation', 'unassign_workstation', 'create_move_request',
         'save_floor_map', 'delete_floor_map', 'user_has_permission'
       )`
    );

    if (funcResult.rows.length >= 5) {
      console.log(`   ✅ Found ${funcResult.rows.length} core functions\n`);
    } else {
      console.log(`   ⚠️  Found only ${funcResult.rows.length} functions (expected 6+)`);
      console.log('   Migration 003 may not be fully applied\n');
      checks.push('functions');
    }

    console.log('5. Checking triggers...');
    const triggerResult = await pool.query(
      `SELECT tgname FROM pg_trigger
       WHERE tgname LIKE '%_notify'`
    );

    if (triggerResult.rows.length >= 5) {
      console.log(`   ✅ Found ${triggerResult.rows.length} notification triggers\n`);
    } else {
      console.log(`   ⚠️  Found only ${triggerResult.rows.length} triggers`);
      console.log('   Migration 002 may not be fully applied\n');
      checks.push('triggers');
    }

    console.log('6. Checking indexes...');
    const indexResult = await pool.query(
      `SELECT COUNT(*) as count FROM pg_indexes
       WHERE schemaname = 'public'
       AND tablename IN ('employees', 'workstations', 'user_profiles')`
    );

    const indexCount = parseInt(indexResult.rows[0].count);
    if (indexCount >= 8) {
      console.log(`   ✅ Found ${indexCount} indexes on core tables\n`);
    } else {
      console.log(`   ⚠️  Found only ${indexCount} indexes (expected 8+)\n`);
    }

    console.log('7. Checking admin user...');
    const adminResult = await pool.query(
      "SELECT COUNT(*) as count FROM user_profiles WHERE role = 'system-admin'"
    );

    const adminCount = parseInt(adminResult.rows[0].count);
    if (adminCount > 0) {
      console.log(`   ✅ Found ${adminCount} admin user(s)\n`);
    } else {
      console.log('   ⚠️  No admin users found');
      console.log('   Run: node server/src/scripts/seed-admin.js\n');
      checks.push('admin');
    }

    console.log('8. Checking RLS status...');
    const rlsResult = await pool.query(
      `SELECT tablename, rowsecurity FROM pg_tables
       WHERE schemaname = 'public'
       AND tablename IN ('employees', 'workstations')
       AND rowsecurity = true`
    );

    if (rlsResult.rows.length > 0) {
      console.log(`   ⚠️  RLS is enabled on ${rlsResult.rows.length} tables`);
      console.log('   This may block queries. Consider disabling for local dev.\n');
    } else {
      console.log('   ✅ RLS is disabled (good for local development)\n');
    }

    console.log('═'.repeat(60));
    if (checks.length === 0) {
      console.log('\n✅ MIGRATION SUCCESSFUL - All checks passed!\n');
      console.log('Next steps:');
      console.log('1. Start backend: cd server && npm start');
      console.log('2. Start frontend: npm run dev');
      console.log('3. Login at: http://localhost:5173\n');
    } else {
      console.log('\n⚠️  MIGRATION INCOMPLETE\n');
      console.log('Issues found with:', checks.join(', '));
      console.log('\nReview the migration guide for solutions.');
      console.log('See: POSTGRESQL_MIGRATION_GUIDE.md\n');
      process.exit(1);
    }

  } catch (error) {
    console.error('\n❌ Verification failed:', error.message);
    console.error('\nCheck your DATABASE_URL in server/.env');
    console.error('Expected format: postgresql://user:password@host:5432/database\n');
    process.exit(1);
  } finally {
    await pool.end();
  }
}

verifyMigration().catch(console.error);
