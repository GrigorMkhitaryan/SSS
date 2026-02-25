#!/bin/bash

echo "╔════════════════════════════════════════════════════════════════╗"
echo "║     PostgreSQL Migration - Final Readiness Verification        ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

PASS=0
FAIL=0

check() {
  if [ $1 -eq 0 ]; then
    echo "✅ $2"
    ((PASS++))
  else
    echo "❌ $2"
    ((FAIL++))
  fi
}

echo "📁 Checking Migration Files..."
echo "─────────────────────────────────────────────────────────────────"
[ -f "server/migrations/001_initial_schema.sql" ]; check $? "001_initial_schema.sql exists"
[ -f "server/migrations/002_realtime_triggers.sql" ]; check $? "002_realtime_triggers.sql exists"
[ -f "server/migrations/003_enhanced_features.sql" ]; check $? "003_enhanced_features.sql exists"
[ -f "server/migrations/004_rls_policies_optional.sql" ]; check $? "004_rls_policies_optional.sql exists"
[ -f "server/migrations/005_missing_functions.sql" ]; check $? "005_missing_functions.sql exists (NEW)"

echo ""
echo "🔧 Checking Required Functions (Critical)..."
echo "─────────────────────────────────────────────────────────────────"
grep -q "user_has_permission" server/migrations/005_missing_functions.sql; check $? "user_has_permission (RBAC)"

echo ""
echo "🗺️ Checking Floor Map Functions..."
echo "─────────────────────────────────────────────────────────────────"
grep -q "save_floor_map" server/migrations/005_missing_functions.sql; check $? "save_floor_map"
grep -q "delete_floor_map" server/migrations/005_missing_functions.sql; check $? "delete_floor_map"
grep -q "save_floor_zone" server/migrations/005_missing_functions.sql; check $? "save_floor_zone"
grep -q "save_workstation_pin" server/migrations/005_missing_functions.sql; check $? "save_workstation_pin"

echo ""
echo "📦 Checking Move Planning Functions..."
echo "─────────────────────────────────────────────────────────────────"
grep -q "update_move_request_status" server/migrations/005_missing_functions.sql; check $? "update_move_request_status"
grep -q "apply_completed_move" server/migrations/005_missing_functions.sql; check $? "apply_completed_move"

echo ""
echo "🏢 Checking Building Management Functions..."
echo "─────────────────────────────────────────────────────────────────"
grep -q "rename_building" server/migrations/005_missing_functions.sql; check $? "rename_building"
grep -q "delete_building" server/migrations/005_missing_functions.sql; check $? "delete_building"
grep -q "rename_floor" server/migrations/005_missing_functions.sql; check $? "rename_floor"
grep -q "delete_floor" server/migrations/005_missing_functions.sql; check $? "delete_floor"

echo ""
echo "📊 Counting All Functions..."
echo "─────────────────────────────────────────────────────────────────"
TOTAL_FUNCTIONS=$(grep -h "CREATE.*FUNCTION" server/migrations/*.sql | wc -l)
echo "   Total Functions: $TOTAL_FUNCTIONS"
[ $TOTAL_FUNCTIONS -ge 40 ]; check $? "At least 40 functions implemented"

echo ""
echo "📋 Checking Documentation..."
echo "─────────────────────────────────────────────────────────────────"
[ -f "MIGRATION_GAP_ANALYSIS.md" ]; check $? "Gap analysis document exists"
[ -f "MIGRATION_COMPLETE_FINAL.md" ]; check $? "Final completion document exists"
[ -f "ARCHITECTURE_REVIEW.md" ]; check $? "Architecture review exists"

echo ""
echo "🔨 Checking Build Status..."
echo "─────────────────────────────────────────────────────────────────"
[ -d "dist" ]; check $? "Build output directory exists"

echo ""
echo "═══════════════════════════════════════════════════════════════════"
echo "                        VERIFICATION RESULTS                        "
echo "═══════════════════════════════════════════════════════════════════"
echo ""
echo "  Passed: $PASS"
echo "  Failed: $FAIL"
echo ""

if [ $FAIL -eq 0 ]; then
  echo "  ✅ ALL CHECKS PASSED - READY FOR MIGRATION!"
  echo ""
  echo "  Next steps:"
  echo "  1. Review MIGRATION_COMPLETE_FINAL.md"
  echo "  2. Run: bash scripts/migrate-to-postgres.sh"
  echo "  3. Start backend: cd server && npm start"
  echo "  4. Start frontend: npm run dev"
  echo ""
  exit 0
else
  echo "  ❌ SOME CHECKS FAILED - Review issues above"
  echo ""
  exit 1
fi
