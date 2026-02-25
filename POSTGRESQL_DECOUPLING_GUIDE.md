# PostgreSQL Decoupling Guide

This guide explains how to decouple the DGSpace Management System from Supabase and run it against standard PostgreSQL.

## Overview

The application has been refactored to:
- ✅ Use a Node.js/Express backend API instead of Supabase client
- ✅ Connect directly to PostgreSQL via `pg` driver
- ✅ Implement JWT-based authentication (replacing Supabase Auth)
- ✅ Use standard PostgreSQL migrations (removing RLS and auth.users dependencies)
- ✅ Replace realtime subscriptions with polling or Server-Sent Events

---

## Architecture

### Before (Supabase-dependent)
```
Frontend (React) → Supabase Client → Supabase API → PostgreSQL
                → Supabase Auth
                → Supabase Realtime
```

### After (Standard PostgreSQL)
```
Frontend (React) → HTTP Client → Express API → PostgreSQL
                                → JWT Auth
                                → SSE/Polling
```

---

## Backend API Setup

### 1. Install Backend Dependencies

```bash
cd server
npm install
```

**Dependencies:**
- `express` - Web framework
- `pg` - PostgreSQL client
- `cors` - CORS middleware
- `dotenv` - Environment configuration
- `jsonwebtoken` - JWT authentication
- `bcryptjs` - Password hashing
- `express-validator` - Input validation
- `helmet` - Security headers
- `compression` - Response compression
- `morgan` - HTTP logging

### 2. Configure Environment

Create `server/.env`:

```env
# Server
PORT=3001
NODE_ENV=development

# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dgspace

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRY=24h

# CORS
CORS_ORIGIN=http://localhost:5173
```

### 3. Database Setup

#### Option A: Fresh PostgreSQL Database

```bash
# Create database
createdb dgspace

# Run migrations
cd server
npm run migrate
```

#### Option B: Convert Existing Supabase Database

The migrations have been rewritten to work with standard PostgreSQL:

1. Remove Supabase-specific features:
   - RLS policies → Handled in backend
   - `auth.users` references → New `auth_users` table
   - Edge functions → Backend endpoints

2. Create `auth_users` table:
```sql
CREATE TABLE IF NOT EXISTS auth_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  encrypted_password text NOT NULL,
  email_confirmed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

3. Run migrations:
```bash
npm run migrate
```

### 4. Start Backend

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

Backend runs on `http://localhost:3001`

---

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/auth/me` | Get current user |
| POST | `/api/auth/change-password` | Change password |
| POST | `/api/auth/forgot-password` | Request password reset |
| POST | `/api/auth/reset-password` | Reset password with token |
| POST | `/api/auth/logout` | Logout (log activity) |

### Employees

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/employees` | Get all employees |
| GET | `/api/employees/:id` | Get employee by ID |
| POST | `/api/employees` | Create employee |
| PUT | `/api/employees/:id` | Update employee |
| DELETE | `/api/employees/:id` | Delete employee |
| POST | `/api/employees/bulk` | Bulk insert employees |

### Workstations

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/workstations` | Get all workstations |
| GET | `/api/workstations/:id` | Get workstation by ID |
| POST | `/api/workstations` | Create workstation |
| PUT | `/api/workstations/:id` | Update workstation |
| DELETE | `/api/workstations/:id` | Delete workstation |
| POST | `/api/workstations/:id/assign` | Assign to employee |
| POST | `/api/workstations/:id/unassign` | Unassign from employee |

### Buildings & Floors

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/buildings` | Get all buildings |
| POST | `/api/buildings` | Create building |
| GET | `/api/floors` | Get all floors |
| POST | `/api/floors` | Create floor |
| GET | `/api/floor-maps` | Get floor maps |
| POST | `/api/floor-maps` | Upload floor map |

### Organization

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/org-entities` | Get organization entities |
| POST | `/api/org-entities` | Create entity |
| GET | `/api/org-hierarchy` | Get hierarchy |

### Move Planning

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/move-requests` | Get move requests |
| POST | `/api/move-requests` | Create move request |
| PUT | `/api/move-requests/:id` | Update move request |
| POST | `/api/move-requests/:id/complete` | Complete move |

### JIRA Integration

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/jira/tickets` | Get JIRA tickets |
| POST | `/api/jira/webhook` | JIRA webhook endpoint |
| GET | `/api/jira/config` | Get JIRA config |
| PUT | `/api/jira/config` | Update JIRA config |

### Audit

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/audit-logs` | Get audit logs |
| POST | `/api/audit-logs` | Create audit entry |

---

## Frontend Changes

### 1. Replace Supabase Client

**Before:**
```typescript
import { createClient } from '@supabase/supabase-js';
const supabase = createClient(url, key);
```

**After:**
```typescript
import { apiClient } from './lib/apiClient';
// apiClient.get(), apiClient.post(), etc.
```

### 2. New HTTP Client

Create `src/lib/apiClient.ts`:

```typescript
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

class ApiClient {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('auth_token');
  }

  setToken(token: string) {
    this.token = token;
    localStorage.setItem('auth_token', token);
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('auth_token');
  }

  private async request(endpoint: string, options: RequestInit = {}) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    return response.json();
  }

  get(endpoint: string) {
    return this.request(endpoint, { method: 'GET' });
  }

  post(endpoint: string, data: any) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  put(endpoint: string, data: any) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  delete(endpoint: string) {
    return this.request(endpoint, { method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
```

### 3. Update Services

**Before (employeeService.ts):**
```typescript
const { data, error } = await supabase
  .from('employees')
  .select('*');
```

**After:**
```typescript
const data = await apiClient.get('/api/employees');
```

### 4. Update Authentication

**Before (AuthContext.tsx):**
```typescript
const { data, error } = await supabase.auth.signInWithPassword({
  email,
  password,
});
```

**After:**
```typescript
const { user, token } = await apiClient.post('/api/auth/login', {
  email,
  password,
});
apiClient.setToken(token);
```

### 5. Replace Realtime

**Option A: Server-Sent Events (SSE)**

Backend:
```javascript
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  // Send events
  const interval = setInterval(() => {
    res.write(`data: ${JSON.stringify({ type: 'update' })}\n\n`);
  }, 5000);

  req.on('close', () => {
    clearInterval(interval);
  });
});
```

Frontend:
```typescript
const eventSource = new EventSource('http://localhost:3001/api/events');
eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  // Handle update
};
```

**Option B: Polling**

```typescript
useEffect(() => {
  const interval = setInterval(async () => {
    const data = await apiClient.get('/api/employees');
    setEmployees(data);
  }, 5000); // Poll every 5 seconds

  return () => clearInterval(interval);
}, []);
```

---

## Migration Scripts

### Plain PostgreSQL Migrations

**Before (Supabase):**
```sql
-- RLS policies
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anon read" ON employees FOR SELECT TO anon USING (true);

-- References auth.users
FOREIGN KEY (user_id) REFERENCES auth.users(id)
```

**After (Standard PostgreSQL):**
```sql
-- No RLS (handled in backend)
-- Use auth_users table
FOREIGN KEY (user_id) REFERENCES auth_users(id)
```

### Running Migrations

```bash
# Using migration script
npm run migrate

# Or manually with psql
psql $DATABASE_URL -f migrations/001_initial_schema.sql
```

---

## Environment Variables

### Frontend (.env)

```env
# API URL
VITE_API_URL=http://localhost:3001

# App Info
VITE_APP_NAME=DGSpace Management System
VITE_APP_VERSION=2.1.0
```

### Backend (server/.env)

```env
# Server
PORT=3001
NODE_ENV=development

# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dgspace

# JWT
JWT_SECRET=your-secret-key
JWT_EXPIRY=24h

# CORS
CORS_ORIGIN=http://localhost:5173
```

---

## Development Workflow

### 1. Start PostgreSQL

```bash
# Using Docker
docker run -d \
  --name dgspace-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=dgspace \
  -p 5432:5432 \
  postgres:15

# Or use local PostgreSQL
```

### 2. Start Backend

```bash
cd server
npm install
npm run migrate
npm run dev
```

### 3. Start Frontend

```bash
npm install
npm run dev
```

### 4. Access Application

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001
- API Docs: http://localhost:3001/api-docs (if Swagger enabled)

---

## Testing

```bash
# Backend tests
cd server
npm test

# Frontend tests
npm test

# Integration tests
npm run test:integration
```

---

## Production Deployment

### 1. Database

```bash
# Production PostgreSQL (e.g., AWS RDS, Google Cloud SQL)
DATABASE_URL=postgresql://user:pass@prod-db.example.com:5432/dgspace
```

### 2. Backend

```bash
# Build and run
cd server
npm start

# Or use PM2
pm2 start src/index.js --name dgspace-api
```

### 3. Frontend

```bash
# Build
npm run build

# Deploy to Vercel, Netlify, etc.
VITE_API_URL=https://api.example.com npm run build
```

---

## Advantages of Decoupling

✅ **Database Independence** - Works with any PostgreSQL instance
✅ **No Vendor Lock-in** - Not tied to Supabase services
✅ **Full Control** - Complete control over auth, RLS, and business logic
✅ **Cost Effective** - No Supabase subscription fees
✅ **Standard Tools** - Use familiar PostgreSQL tools and practices
✅ **Self-Hosted** - Can run entirely on-premises
✅ **Better Testing** - Easier to mock and test
✅ **Performance** - Direct database access, no intermediate layer

---

## Migration Checklist

- [ ] Install backend dependencies
- [ ] Configure `server/.env`
- [ ] Create PostgreSQL database
- [ ] Run migrations
- [ ] Start backend server
- [ ] Create `src/lib/apiClient.ts`
- [ ] Update `src/services/employeeService.ts`
- [ ] Update `src/services/workstationService.ts`
- [ ] Update `src/services/floorMapService.ts`
- [ ] Update `src/contexts/AuthContext.tsx`
- [ ] Update `src/contexts/DataContext.tsx`
- [ ] Replace realtime subscriptions
- [ ] Remove `@supabase/supabase-js` dependency
- [ ] Update `.env` with `VITE_API_URL`
- [ ] Test authentication flow
- [ ] Test all CRUD operations
- [ ] Test move planning
- [ ] Test JIRA integration
- [ ] Update documentation

---

## Support

For issues or questions:
1. Check backend logs: `npm run dev` (watch console)
2. Check frontend network tab for API calls
3. Check PostgreSQL logs: `tail -f /var/log/postgresql/postgresql-15-main.log`
4. Verify environment variables are set correctly

---

## Summary

This decoupling allows the DGSpace Management System to:
- Run on any PostgreSQL database (local, cloud, on-premises)
- Remove dependencies on Supabase services
- Implement custom authentication and authorization
- Have full control over the backend logic
- Use standard PostgreSQL tools and practices
- Be more cost-effective and portable

The application maintains all its features while gaining flexibility and independence!
