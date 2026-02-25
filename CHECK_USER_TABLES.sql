-- Check if user_profiles table exists and its structure
SELECT
  table_name,
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('user_profiles', 'employees', 'users')
ORDER BY table_name, ordinal_position;

-- Check if there are any records in user_profiles
SELECT COUNT(*) as user_profiles_count FROM user_profiles;

-- Check if there are any records in auth.users
SELECT COUNT(*) as auth_users_count FROM auth.users;

-- Check RLS policies on user_profiles
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'user_profiles';
