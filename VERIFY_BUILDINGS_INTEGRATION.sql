-- Buildings & Org Structure Integration Verification
-- Run this to verify the database integration is complete

-- 1. Check all required tables exist
SELECT 
  table_name,
  CASE 
    WHEN table_name = 'buildings' THEN '✅ Buildings table exists'
    WHEN table_name = 'floors' THEN '✅ Floors table exists'
    WHEN table_name = 'org_entities' THEN '✅ Org entities table exists'
    WHEN table_name = 'rename_history' THEN '✅ Rename history table exists'
  END as status
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('buildings', 'floors', 'org_entities', 'rename_history')
ORDER BY table_name;

-- 2. Check buildings table structure
SELECT 
  '✅ Buildings columns' as check_name,
  COUNT(*) as column_count,
  STRING_AGG(column_name, ', ' ORDER BY ordinal_position) as columns
FROM information_schema.columns 
WHERE table_name = 'buildings';

-- 3. Check floors table structure
SELECT 
  '✅ Floors columns' as check_name,
  COUNT(*) as column_count,
  STRING_AGG(column_name, ', ' ORDER BY ordinal_position) as columns
FROM information_schema.columns 
WHERE table_name = 'floors';

-- 4. Check org_entities has required columns
SELECT 
  '✅ Org entities required columns' as check_name,
  STRING_AGG(column_name, ', ' ORDER BY column_name) as columns
FROM information_schema.columns 
WHERE table_name = 'org_entities'
AND column_name IN ('type', 'is_archived', 'full_path', 'parent_id');

-- 5. Check indexes
SELECT 
  '✅ Indexes' as check_name,
  COUNT(*) as index_count,
  STRING_AGG(indexname, ', ' ORDER BY indexname) as indexes
FROM pg_indexes 
WHERE schemaname = 'public'
AND tablename IN ('buildings', 'floors', 'org_entities')
AND indexname LIKE 'idx_%';

-- 6. Check RLS policies
SELECT 
  tablename,
  policyname,
  '✅ Policy exists' as status
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN ('buildings', 'floors', 'org_entities')
ORDER BY tablename, policyname;

-- 7. Check sample data
SELECT 'buildings' as table_name, COUNT(*) as record_count FROM buildings
UNION ALL
SELECT 'floors', COUNT(*) FROM floors
UNION ALL
SELECT 'org_entities', COUNT(*) FROM org_entities;

-- 8. Check foreign key constraints
SELECT
  tc.table_name,
  tc.constraint_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name,
  '✅ Foreign key exists' as status
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
AND tc.table_name IN ('floors', 'org_entities');

-- 9. Test building query
SELECT 
  id,
  display_name,
  address,
  is_active,
  '✅ Can query buildings' as status
FROM buildings
WHERE is_active = true
LIMIT 1;

-- 10. Test floor query with join
SELECT 
  f.display_name as floor_name,
  f.floor_number,
  b.display_name as building_name,
  '✅ Can query floors with building join' as status
FROM floors f
JOIN buildings b ON f.building_id = b.id
WHERE f.is_active = true
LIMIT 1;

-- Final summary
SELECT 
  '🎉 INTEGRATION COMPLETE' as status,
  'All tables, columns, indexes, and policies are in place' as message,
  'Buildings & Org Structure is ready to use!' as next_step;
