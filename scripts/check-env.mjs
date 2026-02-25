#!/usr/bin/env node

import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

console.log('🔍 Checking Supabase environment configuration...\n');

const envPath = join(projectRoot, '.env');

if (!existsSync(envPath)) {
  console.error('❌ .env file not found!\n');
  console.log('Please create a .env file:');
  console.log('  cp .env.example .env\n');
  console.log('Then edit .env with your Supabase credentials.\n');
  process.exit(1);
}

const envContent = readFileSync(envPath, 'utf8');
const envLines = envContent.split('\n').filter(line => line.trim() && !line.startsWith('#'));

const envVars = {};
envLines.forEach(line => {
  const [key, ...valueParts] = line.split('=');
  if (key && valueParts.length > 0) {
    envVars[key.trim()] = valueParts.join('=').trim();
  }
});

const REQUIRED_VARS = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'];
const OPTIONAL_VARS = ['VITE_SUPABASE_SERVICE_ROLE_KEY'];

let hasErrors = false;
let hasWarnings = false;

console.log('Required Variables:');
REQUIRED_VARS.forEach(varName => {
  const value = envVars[varName];

  if (!value || value === '') {
    console.log(`  ❌ ${varName} - MISSING or EMPTY`);
    hasErrors = true;
  } else if (value.includes('your_') || value.includes('placeholder') || value === 'your_supabase_url' || value === 'your_anon_key') {
    console.log(`  ⚠️  ${varName} - Appears to be a placeholder`);
    hasWarnings = true;
  } else {
    console.log(`  ✅ ${varName} - Set`);
  }
});

console.log('\nOptional Variables:');
OPTIONAL_VARS.forEach(varName => {
  const value = envVars[varName];

  if (!value || value === '') {
    console.log(`  ⚪ ${varName} - Not set (optional)`);
  } else if (value.includes('your_') || value.includes('placeholder')) {
    console.log(`  ⚠️  ${varName} - Appears to be a placeholder`);
  } else {
    console.log(`  ✅ ${varName} - Set`);
  }
});

console.log('\nProject Configuration:');
const supabaseUrl = envVars['VITE_SUPABASE_URL'] || '';

if (supabaseUrl) {
  const isLocal = supabaseUrl.includes('localhost') || supabaseUrl.includes('127.0.0.1');
  const isProduction = supabaseUrl.includes('.supabase.co');

  if (isLocal) {
    console.log(`  🏠 Local Development: ${supabaseUrl}`);
  } else if (isProduction) {
    const match = supabaseUrl.match(/https?:\/\/([a-z0-9-]+)\.supabase\.co/);
    if (match) {
      const projectRef = match[1];
      console.log(`  ☁️  Supabase Project: ${projectRef}`);
      console.log(`     URL: ${supabaseUrl}`);
    } else {
      console.log(`  ☁️  Supabase: ${supabaseUrl}`);
    }
  } else {
    console.log(`  🔗 Custom URL: ${supabaseUrl}`);
  }
} else {
  console.log('  ❌ No URL configured');
  hasErrors = true;
}

console.log('');

if (hasErrors) {
  console.error('❌ Environment configuration has errors!\n');
  console.error('Please fix the issues above and ensure all required variables are set.\n');
  console.error('See .env.example for configuration templates.\n');
  process.exit(1);
}

if (hasWarnings) {
  console.warn('⚠️  Environment configuration has warnings!\n');
  console.warn('Some variables appear to be placeholders. Please update them with actual values.\n');
  process.exit(1);
}

console.log('✅ Environment configuration is valid\n');
