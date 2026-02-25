#!/bin/bash

echo "╔══════════════════════════════════════════════════════════╗"
echo "║     VERIFICATION: server/migrations/ EXISTS              ║"
echo "╚══════════════════════════════════════════════════════════╝"
echo ""

# Store current directory
ORIGINAL_DIR=$(pwd)
echo "Current directory: $ORIGINAL_DIR"
echo ""

# Check if we're in project root
if [ ! -f "package.json" ]; then
  echo "⚠️  Not in project root. Looking for project root..."
  if [ -f "../package.json" ]; then
    cd ..
    echo "✅ Found project root: $(pwd)"
  else
    echo "❌ Cannot find project root. Please run from project directory."
    exit 1
  fi
fi

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "1. Checking if server/ directory exists..."
if [ -d "server" ]; then
  echo "   ✅ server/ exists"
else
  echo "   ❌ server/ does NOT exist"
  exit 1
fi

echo ""
echo "2. Checking if server/migrations/ directory exists..."
if [ -d "server/migrations" ]; then
  echo "   ✅ server/migrations/ exists"
else
  echo "   ❌ server/migrations/ does NOT exist"
  exit 1
fi

echo ""
echo "3. Listing server/ contents..."
ls -lh server/ | grep -v "^total"

echo ""
echo "4. Listing server/migrations/ contents..."
ls -lh server/migrations/ | grep -v "^total"

echo ""
echo "5. Counting SQL files..."
SQL_COUNT=$(find server/migrations -name "*.sql" -type f 2>/dev/null | wc -l)
echo "   Found: $SQL_COUNT SQL files"

if [ "$SQL_COUNT" -eq 0 ]; then
  echo "   ❌ No SQL files found!"
  exit 1
fi

echo ""
echo "6. File details:"
for file in server/migrations/*.sql; do
  if [ -f "$file" ]; then
    SIZE=$(ls -lh "$file" | awk '{print $5}')
    LINES=$(wc -l < "$file")
    echo "   - $(basename "$file"): $SIZE, $LINES lines"
  fi
done

echo ""
echo "7. Content preview (first 10 lines of each file):"
for file in server/migrations/*.sql; do
  if [ -f "$file" ]; then
    echo ""
    echo "   📄 $(basename "$file"):"
    head -10 "$file" | sed 's/^/      /'
  fi
done

echo ""
echo "8. Absolute paths:"
for file in server/migrations/*.sql; do
  if [ -f "$file" ]; then
    echo "   $(realpath "$file")"
  fi
done

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ VERIFICATION COMPLETE"
echo ""
echo "Summary:"
echo "  - server/ directory: ✅ EXISTS"
echo "  - server/migrations/ directory: ✅ EXISTS"
echo "  - SQL migration files: ✅ $SQL_COUNT FOUND"
echo ""
echo "If ChatGPT cannot see these files, it may be due to:"
echo "  1. Different working directory"
echo "  2. Stale file system cache"
echo "  3. Limited directory access"
echo "  4. Viewing different repository snapshot"
echo ""
echo "But the files DEFINITELY exist in this workspace! 🎉"
