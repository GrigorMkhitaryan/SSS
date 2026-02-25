# DGSpace Management System v2.1.0

A comprehensive workspace management system built with React, TypeScript, and Supabase.

## 🚀 Quick Start

```bash
# 1. Run automated setup (recommended)
chmod +x scripts/quick-start.sh
./scripts/quick-start.sh

# 2. Start development server
npm run dev

# 3. Open browser
open http://localhost:5173
```

**That's it!** The script will:
- Start Supabase
- Configure environment
- Install dependencies
- Apply migrations
- Create admin user

**Login:**
- Email: `admin@example.com`
- Password: `Admin123!`

## 📚 Documentation

- **[Local Deployment Guide](LOCAL_DEPLOYMENT_COMPLETE_GUIDE.md)** - Complete setup instructions
- **[Migration Architecture](MIGRATION_ARCHITECTURE.md)** - Dual-mode migration system explained
- **[Why Two Migration Folders?](WHY_TWO_MIGRATION_FOLDERS.md)** - Understanding supabase/ vs server/
- **[Migration Refactor Summary](MIGRATION_REFACTOR_COMPLETE.md)** - Database migration details
- **[Connection Fix Guide](CONNECTION_FAILURE_FIX_COMPLETE.md)** - Troubleshooting database issues

## 🎯 Features

### 📊 Dashboard & Analytics
- Real-time occupancy monitoring
- Interactive workspace visualization
- Comprehensive search functionality
- Dark/light theme support
- Live database sync

### 👥 Employee Management
- Complete CRUD operations
- Excel import/export
- Advanced filtering and search
- Bulk operations support
- Automatic seat assignment
- Audit trail tracking

### 🏢 Workstation Management
- Interactive floor maps with SVG support
- Real-time status tracking
- Room type and number management
- Bulk status updates
- Assignment history
- Zone-based organization

### 🏗️ Building & Floor Management
- Multi-building support
- Floor map uploads
- Zone definitions
- Workstation positioning
- Occupancy tracking

### 🔄 Move Planning
- Move request workflow
- Team/department moves
- Scheduled relocations
- Approval process
- Move history tracking

### 🎫 JIRA Integration
- Webhook support
- Onboarding request management
- Seat change processing
- Status tracking
- Ticket creation automation

### 📈 Reports & Analytics
- Occupancy summary reports
- Workstation details
- Employee assignment tracking
- Department breakdown
- Excel export functionality
- Audit logs

### 🔐 Security & Access Control
- Row Level Security (RLS)
- Role-based permissions (RBAC)
- User authentication
- Audit logging
- Password management
- Session tracking

## 🛠️ Technology Stack

### Frontend
- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **Lucide React** - Icons
- **React Router** - Navigation
- **Zustand** - State management

### Backend & Database (Dual Mode)
This application supports **two deployment modes**:

**Mode 1: Supabase (Default)**
- **Supabase** - Backend as a Service
- **PostgreSQL** - Managed database
- **Row Level Security** - Access control
- **Supabase Realtime** - Live updates
- **Edge Functions** - Serverless functions
- **Migrations:** `supabase/migrations/` (73 files)

**Mode 2: Local PostgreSQL**
- **Node.js + Express** - Custom backend
- **PostgreSQL** - Self-hosted database
- **JWT + Middleware** - Access control
- **SSE + LISTEN/NOTIFY** - Live updates
- **REST API** - Standard endpoints
- **Migrations:** `server/migrations/` (2 files)

*Set `VITE_USE_SUPABASE=false` to use local PostgreSQL mode.*

### Data & Files
- **XLSX** - Excel handling
- **React-PDF** - PDF viewing
- **FileSaver** - File downloads

### Monitoring (Optional)
- **Sentry** - Error tracking
- **LogRocket** - Session replay

## 📦 Installation

### Prerequisites

- Node.js 18+ and npm
- Supabase CLI (`npm install -g supabase`)
- Docker (for local Supabase)
- Git

### Automated Setup

```bash
# Clone repository
git clone <repository-url>
cd dgspace-management-system

# Run quick start
chmod +x scripts/quick-start.sh
./scripts/quick-start.sh
```

### Manual Setup

```bash
# 1. Start Supabase
supabase start

# 2. Configure environment
cp .env.example .env
# Edit .env with Supabase credentials from 'supabase start' output

# 3. Install dependencies
npm install

# 4. Apply migrations
supabase db reset

# 5. Create admin user
# Go to http://localhost:54323 → Authentication → Users → Add User

# 6. Start dev server
npm run dev
```

See [LOCAL_DEPLOYMENT_COMPLETE_GUIDE.md](LOCAL_DEPLOYMENT_COMPLETE_GUIDE.md) for detailed instructions.

## 📁 Project Structure

```
dgspace-management-system/
├── src/
│   ├── components/        # React components
│   ├── contexts/          # React contexts
│   ├── hooks/             # Custom hooks
│   ├── services/          # API services
│   ├── types/             # TypeScript types
│   ├── utils/             # Utility functions
│   └── main.tsx          # Entry point
├── supabase/
│   └── migrations/
│       ├── 00000000000000_initial_schema.sql       # Complete schema
│       └── 00000000000001_functions_and_triggers.sql # Functions
├── scripts/
│   ├── quick-start.sh           # Automated setup
│   └── verify-migrations.sql    # Verification script
├── docs/                  # Documentation
├── .env.example          # Environment template
└── package.json          # Dependencies
```

## 🗄️ Database Schema

### Core Tables (24)

**User Management:**
- roles, permissions, user_profiles, user_role_assignments

**Directory:**
- employees, workstations, workstation_assignments

**Buildings:**
- buildings, floors, floor_maps, floor_zones, workstation_pins

**Organization:**
- org_entities, org_hierarchy, rename_history

**Move Planning:**
- move_requests, move_request_items, move_type_definitions

**JIRA:**
- jira_config, jira_tickets, webhook_logs

**Audit & Security:**
- audit_logs, user_activity_log, password_reset_tokens, receptionist_floor_assignments

**Types:**
- workstation_types, room_types

### Key Functions (9)

- `handle_new_user()` - Auto-create user profile
- `assign_workstation()` - Assign workstation to employee
- `unassign_workstation()` - Unassign workstation
- `log_audit_entry()` - Create audit log
- `perform_audit_undo()` - Undo changes
- `insert_jira_ticket()` - Insert JIRA ticket
- `apply_completed_move()` - Apply move request
- `update_updated_at_column()` - Auto-update timestamps
- `generate_employee_code()` - Generate employee codes

## 🔒 Security

### Row Level Security (RLS)

All tables have RLS enabled with appropriate policies:

**Public Access (Anonymous):**
- Read employees directory
- Read workstations (active only)
- Read buildings, floors, floor maps
- Read organization entities

**Authenticated Access:**
- Read own user profile
- Read audit logs
- Read JIRA tickets
- Read move requests

**Service Role:**
- Full access (bypasses RLS)
- Used for admin operations
- Required for backend functions

### User Roles

1. **admin** - Full system access
2. **hr_manager** - Manage employees and users
3. **facility_manager** - Manage workstations and buildings
4. **receptionist** - Front desk operations
5. **employee** - Directory access only

## 🧪 Testing

```bash
# Type check
npm run typecheck

# Build for production
npm run build

# Verify migrations
psql postgresql://postgres:postgres@localhost:54322/postgres -f scripts/verify-migrations.sql
```

## 📊 Environment Variables

```env
# Supabase (required)
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_SUPABASE_SERVICE_ROLE_KEY=your-service-key

# App Info
VITE_APP_NAME=DGSpace Management System
VITE_APP_VERSION=2.1.0

# Monitoring (optional)
VITE_SENTRY_DSN=
VITE_SENTRY_ENVIRONMENT=local
VITE_LOGROCKET_APP_ID=
```

## 🚀 Deployment

### Local Development
```bash
npm run dev
```

### Production Build
```bash
npm run build
npm run preview
```

### Production Database

1. Link to production Supabase:
   ```bash
   supabase link --project-ref your-project-ref
   ```

2. Push migrations:
   ```bash
   supabase db push
   ```

3. Update environment variables in your deployment platform

4. Deploy frontend (Vercel, Netlify, etc.)

## 🐛 Troubleshooting

### Database Connection Failed

**Solution:** Check Supabase is running and credentials are correct
```bash
supabase status
```

### Missing Tables

**Solution:** Reset database and reapply migrations
```bash
supabase db reset
```

### RLS Permission Denied

**Solution:** Ensure service role key is in `.env`

### Can't Login

**Solution:** Check admin user exists in Supabase Studio → Authentication → Users

See [CONNECTION_FAILURE_FIX_COMPLETE.md](CONNECTION_FAILURE_FIX_COMPLETE.md) for detailed troubleshooting.

## 📝 Scripts

```bash
# Development
npm run dev              # Start dev server
npm run build            # Build for production
npm run preview          # Preview production build

# Code Quality
npm run lint             # Run ESLint
npm run typecheck        # TypeScript type checking

# Database
supabase start           # Start local Supabase
supabase stop            # Stop local Supabase
supabase status          # Check Supabase status
supabase db reset        # Reset database
supabase db push         # Push migrations

# Setup
./scripts/quick-start.sh # Automated setup
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and type check
5. Submit a pull request

## 📄 License

This project is proprietary software. All rights reserved.

## 🆘 Support

For issues, questions, or feature requests:
1. Check the documentation in the `docs/` folder
2. Review troubleshooting guides
3. Contact the development team

## 🎉 Credits

Built with ❤️ using:
- React + TypeScript
- Supabase
- Tailwind CSS
- Vite

---

**Version:** 2.1.0
**Last Updated:** November 2025

For detailed setup instructions, see [LOCAL_DEPLOYMENT_COMPLETE_GUIDE.md](LOCAL_DEPLOYMENT_COMPLETE_GUIDE.md)
