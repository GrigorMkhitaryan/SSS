#!/usr/bin/env node

/**
 * Apply All Migrations Script (Node.js version)
 *
 * This script applies all Supabase migrations to a PostgreSQL database
 * in chronological order.
 *
 * Usage:
 *   node scripts/apply-migrations.js
 *
 * Environment Variables:
 *   DB_HOST     - Database host (default: localhost)
 *   DB_PORT     - Database port (default: 5432)
 *   DB_NAME     - Database name (default: bolt_local)
 *   DB_USER     - Database user (default: postgres)
 *   DB_PASSWORD - Database password (required)
 *
 * Prerequisites:
 *   npm install pg
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✓ ${message}`, 'green');
}

function logError(message) {
  log(`✗ ${message}`, 'red');
}

function logWarning(message) {
  log(`⚠ ${message}`, 'yellow');
}

function logInfo(message) {
  log(message, 'blue');
}

async function promptPassword() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question('Enter PostgreSQL password: ', (password) => {
      rl.close();
      resolve(password);
    });
  });
}

async function applyMigrations() {
  log('╔══════════════════════════════════════════════════════════╗', 'blue');
  log('║         Bolt Database Migration Applicator               ║', 'blue');
  log('╚══════════════════════════════════════════════════════════╝', 'blue');
  console.log();

  // Configuration
  const config = {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'bolt_local',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
  };

  // Prompt for password if not provided
  if (!config.password) {
    config.password = await promptPassword();
  }

  logInfo('Configuration:');
  console.log(`  Host:     ${config.host}`);
  console.log(`  Port:     ${config.port}`);
  console.log(`  Database: ${config.database}`);
  console.log(`  User:     ${config.user}`);
  console.log();

  // Get migration files
  const migrationsDir = path.join(__dirname, '..', 'supabase', 'migrations');

  if (!fs.existsSync(migrationsDir)) {
    logError(`Migration directory not found: ${migrationsDir}`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    logError('No migration files found');
    process.exit(1);
  }

  console.log(`  Migrations: ${files.length} files`);
  console.log();

  // Connect to default postgres database to check if target DB exists
  logInfo('Testing database connection...');
  const defaultClient = new Client({
    ...config,
    database: 'postgres',
  });

  try {
    await defaultClient.connect();
    logSuccess('Connection successful');

    // Check if database exists
    const result = await defaultClient.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [config.database]
    );

    if (result.rows.length === 0) {
      logWarning(`Database '${config.database}' does not exist. Creating...`);
      await defaultClient.query(`CREATE DATABASE ${config.database}`);
      logSuccess('Database created');
    } else {
      logSuccess('Database exists');
    }

    await defaultClient.end();
  } catch (error) {
    logError(`Failed to connect: ${error.message}`);
    process.exit(1);
  }

  console.log();
  log('╔══════════════════════════════════════════════════════════╗', 'blue');
  log('║              Applying Migrations                         ║', 'blue');
  log('╚══════════════════════════════════════════════════════════╝', 'blue');
  console.log();

  // Connect to target database
  const client = new Client(config);
  await client.connect();

  let successCount = 0;
  let failCount = 0;

  // Apply each migration
  for (const file of files) {
    logInfo(`Applying: ${file}`);

    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, 'utf8');

    try {
      await client.query(sql);
      logSuccess('Success');
      successCount++;
    } catch (error) {
      logError('Failed');
      failCount++;
      console.log();
      logError(`Migration file: ${file}`);
      logError(`Error: ${error.message}`);
      console.log();
      logWarning('Try running manually to see full error:');
      console.log(`  psql -h ${config.host} -p ${config.port} -U ${config.user} -d ${config.database} -f "${filePath}"`);
      console.log();
      logError('Stopping migration process due to error');
      break;
    }

    console.log();
  }

  await client.end();

  // Summary
  log('╔══════════════════════════════════════════════════════════╗', 'blue');
  log('║                   Summary                                ║', 'blue');
  log('╚══════════════════════════════════════════════════════════╝', 'blue');
  logSuccess(`Successful migrations: ${successCount}`);

  if (failCount > 0) {
    logError(`Failed migrations:     ${failCount}`);
    console.log();
    log('╔══════════════════════════════════════════════════════════╗', 'red');
    log('║     Migration process failed                             ║', 'red');
    log('╚══════════════════════════════════════════════════════════╝', 'red');
    process.exit(1);
  } else {
    logSuccess('Failed migrations:     0');
    console.log();
    log('╔══════════════════════════════════════════════════════════╗', 'green');
    log('║     All migrations applied successfully! 🎉              ║', 'green');
    log('╚══════════════════════════════════════════════════════════╝', 'green');
    console.log();
    logInfo('Next steps:');
    console.log(`  1. Run verification script: ${colors.yellow}node scripts/verify-database.js${colors.reset}`);
    console.log(`  2. Connect to database: ${colors.yellow}psql -h ${config.host} -p ${config.port} -U ${config.user} -d ${config.database}${colors.reset}`);
    console.log(`  3. Start your application: ${colors.yellow}npm run dev${colors.reset}`);
  }
}

// Run the script
applyMigrations().catch((error) => {
  logError(`Unexpected error: ${error.message}`);
  console.error(error);
  process.exit(1);
});
