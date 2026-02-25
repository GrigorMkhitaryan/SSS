# 🚀 PostgreSQL Migration - Quick Start

## ⚡ Automated Migration (Recommended)

```bash
# Run the automated migration script
bash scripts/migrate-to-postgres.sh
```

This script will:
- ✅ Check PostgreSQL installation
- ✅ Create database
- ✅ Enable extensions
- ✅ Apply all migrations
- ✅ Create environment files
- ✅ Install dependencies
- ✅ Seed admin user
- ✅ Verify everything works

**Time: 5-10 minutes**

---

## 🔧 Manual Migration (If you want control)

### 1. Create Database (2 min)
```bash
sudo -u postgres psql
CREATE DATABASE dgspace;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
\q
```

### 2. Apply Migrations (3 min)
```bash
psql -U postgres dgspace -f server/migrations/001_initial_schema.sql
psql -U postgres dgspace -f server/migrations/002_realtime_triggers.sql
psql -U postgres dgspace -f server/migrations/003_enhanced_features.sql
```

### 3. Configure Environment (2 min)
```bash
# server/.env
cat > server/.env << 'EOF'
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dgspace
JWT_SECRET=$(openssl rand -hex 64)
PORT=3001
CORS_ORIGIN=http://localhost:5173
EOF

# .env (root)
echo "VITE_API_URL=http://localhost:3001" > .env
```

### 4. Install & Seed (3 min)
```bash
cd server && npm install && cd ..
npm install
node server/src/scripts/seed-admin.js
```

### 5. Start Services (1 min)
```bash
# Terminal 1
cd server && npm start

# Terminal 2
npm run dev
```

### 6. Login
- URL: http://localhost:5173
- Email: admin@dgspace.com
- Password: Admin123!

---

## 🆘 Quick Troubleshooting

### Issue: "extension does not exist"
```bash
psql -U postgres dgspace
CREATE EXTENSION "uuid-ossp";
CREATE EXTENSION "pgcrypto";
```

### Issue: "Connection refused"
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql
# or
brew services list | grep postgresql
```

### Issue: "No admin user"
```bash
node server/src/scripts/seed-admin.js
```

### Issue: "Build fails"
```bash
rm -rf node_modules package-lock.json
npm install
npm run build
```

### Issue: "Port already in use"
```bash
# Change port in server/.env
PORT=3002

# Update frontend .env
VITE_API_URL=http://localhost:3002
```

---

## ✅ Verify Migration

```bash
# Run verification script
node server/src/scripts/verify-migration.js

# Manual checks
psql -U postgres dgspace -c "SELECT COUNT(*) FROM employees;"
curl http://localhost:3001/health
```

---

## 📚 Need More Help?

See detailed guide: `POSTGRESQL_MIGRATION_GUIDE.md`

**Covers:**
- 15 common issues with solutions
- Step-by-step troubleshooting
- Performance optimization
- Production deployment tips
- Rollback procedures

---

## 🎯 Expected Results

After successful migration:

✅ Backend server running on port 3001
✅ Frontend running on port 5173
✅ Admin login works
✅ Dashboard loads
✅ Can create employees
✅ Real-time updates work
✅ No console errors

**Total Time: 10-15 minutes**

---

## 📞 Still Having Issues?

1. Check logs: `tail -f server/logs/*.log`
2. Run verification: `node server/src/scripts/verify-migration.js`
3. Check PostgreSQL: `psql -U postgres dgspace -c "SELECT version();"`
4. Review guide: `POSTGRESQL_MIGRATION_GUIDE.md`

---

**You got this! 💪**
