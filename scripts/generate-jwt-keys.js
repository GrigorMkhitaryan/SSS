#!/usr/bin/env node

/**
 * JWT Key Generator for Local Supabase Alternative
 *
 * This script generates JWT keys that can be used with your local PostgreSQL
 * setup to replace Supabase's JWT authentication.
 *
 * Usage: node scripts/generate-jwt-keys.js
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

console.log('🔐 JWT Key Generator for DG Space Management System\n');

// Generate a secure random secret
const jwtSecret = crypto.randomBytes(64).toString('hex');

// Create payload for anon key (public access)
const anonPayload = {
  role: 'anon',
  iss: 'dgspace-local',
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + (10 * 365 * 24 * 60 * 60) // 10 years
};

// Create payload for service role key (admin access)
const servicePayload = {
  role: 'service_role',
  iss: 'dgspace-local',
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + (10 * 365 * 24 * 60 * 60) // 10 years
};

// Simple JWT encoding (for demo purposes)
// In production, use a proper JWT library like jsonwebtoken
function createSimpleJWT(payload, secret) {
  const header = {
    alg: 'HS256',
    typ: 'JWT'
  };

  const base64Header = Buffer.from(JSON.stringify(header)).toString('base64url');
  const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${base64Header}.${base64Payload}`)
    .digest('base64url');

  return `${base64Header}.${base64Payload}.${signature}`;
}

const anonKey = createSimpleJWT(anonPayload, jwtSecret);
const serviceKey = createSimpleJWT(servicePayload, jwtSecret);

console.log('✅ Keys generated successfully!\n');
console.log('━'.repeat(80));
console.log('\n📋 Add these to your .env.production file:\n');
console.log('# JWT Configuration');
console.log(`JWT_SECRET=${jwtSecret}\n`);
console.log('# Supabase Alternative Keys');
console.log(`VITE_SUPABASE_ANON_KEY=${anonKey}`);
console.log(`VITE_SUPABASE_SERVICE_ROLE_KEY=${serviceKey}\n`);
console.log('━'.repeat(80));
console.log('\n⚠️  IMPORTANT SECURITY NOTES:');
console.log('  1. Keep these keys SECRET and never commit them to version control');
console.log('  2. Store them securely in your .env.production file');
console.log('  3. Set file permissions: chmod 600 .env.production');
console.log('  4. These keys provide full access to your database');
console.log('  5. Rotate these keys periodically for security\n');

// Optionally save to a file
const outputPath = path.join(__dirname, '..', '.env.generated');
const envContent = `# Generated JWT Keys - ${new Date().toISOString()}
# DO NOT COMMIT THIS FILE TO VERSION CONTROL

JWT_SECRET=${jwtSecret}
VITE_SUPABASE_ANON_KEY=${anonKey}
VITE_SUPABASE_SERVICE_ROLE_KEY=${serviceKey}

# Copy these values to your .env.production file
# Then delete this file: rm .env.generated
`;

try {
  fs.writeFileSync(outputPath, envContent, { mode: 0o600 });
  console.log(`💾 Keys also saved to: ${outputPath}`);
  console.log('   Copy to .env.production and delete the generated file\n');
} catch (error) {
  console.error('⚠️  Could not save to file:', error.message);
  console.log('   Please copy the keys manually from above\n');
}

console.log('━'.repeat(80));
console.log('\n✨ Setup complete! Next steps:');
console.log('  1. Copy the keys to your .env.production file');
console.log('  2. Delete .env.generated file if created');
console.log('  3. Update your database connection settings');
console.log('  4. Test the application with new configuration\n');
