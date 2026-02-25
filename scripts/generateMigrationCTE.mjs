#!/usr/bin/env node

import { readdir } from 'fs/promises';
import { writeFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const repoRoot = join(__dirname, '..');

async function generateMigrationCTE() {
  try {
    console.log('🔍 Scanning supabase/migrations directory...');
    
    const migrationsDir = join(repoRoot, 'supabase', 'migrations');
    const files = await readdir(migrationsDir);
    
    // Filter and sort SQL files
    const sqlFiles = files
      .filter(file => file.endsWith('.sql'))
      .filter(file => /^\d{14}_/.test(file)) // Must start with 14-digit timestamp
      .sort(); // Sort alphabetically (which is chronological for timestamp prefixes)
    
    console.log(`📁 Found ${sqlFiles.length} migration files`);
    
    if (sqlFiles.length === 0) {
      console.log('⚠️  No migration files found in supabase/migrations/');
      return;
    }
    
    // Extract version and name for each file
    const migrations = sqlFiles.map(filename => {
      const match = filename.match(/^(\d{14})_(.+)\.sql$/);
      if (!match) {
        throw new Error(`Invalid migration filename format: ${filename}`);
      }
      
      const [, version] = match;
      return {
        version,
        name: filename, // Use full filename including .sql extension
        filename
      };
    });
    
    console.log('📋 Processing migrations:');
    migrations.forEach((migration, index) => {
      console.log(`   ${index + 1}. ${migration.version} -> ${migration.name}`);
    });
    
    // Generate CTE SQL
    const values = migrations.map(migration => 
      `    ('${migration.version}','${migration.name}')`
    ).join(',\n');
    
    const cteContent = `with code(version, name) as (\n  values\n${values}\n)`;
    
    // Write to file
    const outputPath = join(repoRoot, 'code_migrations_cte.sql');
    await writeFile(outputPath, cteContent, 'utf8');
    
    console.log(`✅ Generated CTE file: ${outputPath}`);
    console.log(`📊 Total migrations: ${migrations.length}`);
    
    // Print the content for copying
    console.log('\n🎯 COPY THIS SQL FOR SUPABASE STUDIO:');
    console.log('=====================================');
    console.log(cteContent);
    console.log('=====================================');
    
    return cteContent;
    
  } catch (error) {
    console.error('❌ Error generating migration CTE:', error);
    throw error;
  }
}

// Run the script
generateMigrationCTE()
  .then(() => {
    console.log('\n✅ CTE generation completed successfully!');
    console.log('📋 Next steps:');
    console.log('1. Copy the SQL above and paste into Supabase Studio');
    console.log('2. Add the drift analysis queries to identify specific drift');
    console.log('3. Follow the reconciliation procedures');
  })
  .catch(error => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });