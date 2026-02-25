#!/usr/bin/env node

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');
const envPath = join(projectRoot, '.env');

const REQUIRED_VARS = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY'
];

const OPTIONAL_VARS = [
  'VITE_SUPABASE_SERVICE_ROLE_KEY'
];

console.log('🔍 Validating environment configuration...\n');

try {
  const envContent = readFileSync(envPath, 'utf-8');
  const envLines = envContent.split('\n').filter(line => line.trim() && !line.startsWith('#'));

  const envVars = {};
  envLines.forEach(line => {
    const [key, ...valueParts] = line.split('=');
    if (key && valueParts.length > 0) {
      envVars[key.trim()] = valueParts.join('=').trim();
    }
  });

  let hasErrors = false;

  console.log('Required Variables:');
  REQUIRED_VARS.forEach(varName => {
    if (!envVars[varName] || envVars[varName] === '') {
      console.log(`  ❌ ${varName} - MISSING or EMPTY`);
      hasErrors = true;
    } else {
      const value = envVars[varName];
      const isPlaceholder = value.includes('your_') || value.includes('placeholder');

      if (isPlaceholder) {
        console.log(`  ⚠️  ${varName} - Found but appears to be a placeholder`);
        hasErrors = true;
      } else {
        console.log(`  ✅ ${varName} - OK`);
      }
    }
  });

  console.log('\nOptional Variables:');
  OPTIONAL_VARS.forEach(varName => {
    if (!envVars[varName] || envVars[varName] === '') {
      console.log(`  ⚪ ${varName} - Not set (optional)`);
    } else {
      console.log(`  ✅ ${varName} - Set`);
    }
  });

  console.log('\nDatabase Configuration:');
  if (envVars['VITE_SUPABASE_URL']) {
    const url = envVars['VITE_SUPABASE_URL'];
    const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
    const isProduction = url.includes('.supabase.co');

    if (isLocal) {
      console.log(`  🏠 Local Development: ${url}`);
    } else if (isProduction) {
      console.log(`  ☁️  Production Supabase: ${url}`);
    } else {
      console.log(`  🔗 Custom URL: ${url}`);
    }
  }

  console.log('');

  if (hasErrors) {
    console.error('❌ Environment validation failed!');
    console.error('\nPlease ensure your .env file has all required variables set.');
    console.error('See .env.example for configuration templates.\n');
    process.exit(1);
  } else {
    console.log('✅ Environment configuration is valid\n');
  }

} catch (error) {
  if (error.code === 'ENOENT') {
    console.error('❌ .env file not found!');
    console.error('\nPlease create a .env file in the project root.');
    console.error('You can copy .env.example as a starting point:\n');
    console.error('  cp .env.example .env\n');
    console.error('Then edit .env with your actual credentials.\n');
  } else {
    console.error('❌ Error reading .env file:', error.message);
  }
  process.exit(1);
}
