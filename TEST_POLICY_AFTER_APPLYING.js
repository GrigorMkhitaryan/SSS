// Run this script AFTER applying the SQL to verify it worked
// Usage: node TEST_POLICY_AFTER_APPLYING.js

import { createClient } from '@supabase/supabase-js';

const url = 'https://fbxpnvaughtzrdnhybdy.supabase.co';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZieHBudmF1Z2h0enJkbmh5YmR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUwODY4MDMsImV4cCI6MjA3MDY2MjgwM30.bk6DfX_KcRQ8ypGWM3QyePZHPomyx4BOrrM_91BShTA';

const supabase = createClient(url, anonKey);

async function testPolicy() {
  console.log('╔═══════════════════════════════════════════════════════════╗');
  console.log('║       TESTING RLS POLICY FOR ANONYMOUS INSERT            ║');
  console.log('╚═══════════════════════════════════════════════════════════╝');
  console.log('');

  console.log('Database:', url);
  console.log('');

  // Test INSERT
  const testEmail = 'policy_test_' + Date.now() + '@example.com';
  console.log('Attempting to insert employee with email:', testEmail);
  console.log('');

  const { data, error } = await supabase
    .from('employees')
    .insert([{
      email: testEmail,
      name: 'Policy',
      surname: 'Test',
      role: 'employee',
      position: 'Tester',
      department: 'IT',
      directorate: 'Technology',
      company_name: 'Test Company',
      status: 'active'
    }])
    .select()
    .single();

  console.log('─'.repeat(60));

  if (error) {
    console.log('');
    console.log('❌ POLICY NOT WORKING - INSERT FAILED');
    console.log('');
    console.log('Error:', error.message);
    console.log('Code:', error.code);
    console.log('');
    console.log('This means the SQL policy was NOT applied successfully.');
    console.log('');
    console.log('Please try these steps:');
    console.log('');
    console.log('1. Make sure you\'re in the correct project:');
    console.log('   https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy');
    console.log('');
    console.log('2. Go to SQL Editor (left sidebar)');
    console.log('');
    console.log('3. Click "New Query"');
    console.log('');
    console.log('4. Paste this EXACT SQL:');
    console.log('');
    console.log('   CREATE POLICY "allow_anon_insert"');
    console.log('     ON public.employees');
    console.log('     FOR INSERT');
    console.log('     TO anon');
    console.log('     WITH CHECK (true);');
    console.log('');
    console.log('5. Click RUN (green button, bottom right)');
    console.log('');
    console.log('6. Look for "Success. No rows returned" message');
    console.log('');
    console.log('7. Run this test script again: node TEST_POLICY_AFTER_APPLYING.js');
    console.log('');
  } else {
    console.log('');
    console.log('✅ SUCCESS! POLICY IS WORKING!');
    console.log('');
    console.log('Created employee:');
    console.log('  ID:', data.id);
    console.log('  Email:', data.email);
    console.log('  Name:', data.name, data.surname);
    console.log('');
    console.log('🎉 The permission denied error should now be fixed!');
    console.log('');
    console.log('Refresh your application and try adding an employee.');
    console.log('');
  }

  console.log('─'.repeat(60));
}

testPolicy().catch(console.error);
