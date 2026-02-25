# DGSpace Management System - Setup Guide

## 🚀 Quick Start

### Prerequisites
- **Node.js**: Version 18.0 or higher
- **npm**: Version 8.0 or higher (comes with Node.js)
- **Modern Browser**: Chrome, Firefox, Safari, or Edge
- **Git**: For version control (optional)

### Installation Steps

1. **Clone or Download the Project**
   ```bash
   # If using Git
   git clone <repository-url>
   cd dgspace-management-system
   
   # Or download and extract the ZIP file
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Start Development Server**
   ```bash
   npm run dev
   ```

4. **Open in Browser**
   - Navigate to `http://localhost:5173`
   - The application will automatically reload when you make changes

## 🔧 Development Setup

### Project Structure Overview
```
dgspace-management-system/
├── public/                 # Static assets
├── src/                   # Source code
│   ├── components/        # React components
│   ├── contexts/         # React Context providers
│   ├── hooks/            # Custom React hooks
│   ├── reducers/         # State management
│   ├── types/            # TypeScript definitions
│   └── test/             # Test files
├── docs/                 # Documentation
├── package.json          # Dependencies and scripts
├── vite.config.ts        # Build configuration
└── tailwind.config.js    # Styling configuration
```

### Available Scripts

```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm run preview      # Preview production build locally

# Code Quality
npm run lint         # Run ESLint
npm run typecheck    # Run TypeScript compiler check

# Testing
npm test            # Run test suite
npm run test:watch  # Run tests in watch mode
```

## 🎯 First Time Setup

### 1. Demo User Accounts

The system comes with pre-configured demo accounts:

| Role | Email | Password | Capabilities |
|------|-------|----------|-------------|
| **System Admin** | `admin@dgspace.com` | `password` | Full system access |
| **HR Business Partner** | `hr@dgspace.com` | `password` | Employee & workspace management |
| **Manager** | `manager@dgspace.com` | `password` | Limited employee access |
| **Receptionist** | `reception@dgspace.com` | `password` | Floor-specific access |

### 2. Initial Data

The system includes sample data:
- **3 Buildings**: Main Building, Annex Building, Tower Building
- **Sample Employees**: Pre-loaded with various roles and assignments
- **Sample Workstations**: Configured across different floors and zones
- **Floor Maps**: Basic zone layouts for demonstration

### 3. Theme Configuration

- **Default Theme**: Light mode
- **Theme Toggle**: Available in top navigation
- **Persistence**: Theme preference saved to localStorage

## ⚙️ Configuration Options

### Environment Variables (Optional)

Create a `.env` file in the root directory for optional features:

```env
# Error Monitoring (Optional)
VITE_SENTRY_DSN=your_sentry_dsn_here

# Session Recording (Optional)
VITE_LOGROCKET_APP_ID=your_logrocket_app_id_here

# App Version (Optional)
VITE_APP_VERSION=2.1.0
```

**Note**: These are completely optional. The app works perfectly without them.

### Customization Options

#### 1. Color Scheme
Edit `tailwind.config.js`:
```javascript
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: {
          500: '#00AABE', // Change primary color
          // ... other shades
        }
      }
    }
  }
}
```

#### 2. Font Configuration
Edit `src/index.css`:
```css
@import url('https://fonts.googleapis.com/css2?family=YourFont:wght@300;400;500;700&display=swap');

body {
  font-family: 'YourFont', sans-serif;
}
```

#### 3. Building Configuration
Edit `src/contexts/DataContext.tsx`:
```typescript
const buildings = [
  { id: 'building-1', name: 'Your Building Name' },
  // Add more buildings
];
```

#### 4. Role Permissions
Edit `src/contexts/AuthContext.tsx`:
```typescript
const ROLE_PERMISSIONS = {
  'your-custom-role': [
    'permission-1',
    'permission-2',
    // Add permissions
  ]
};
```

## 🗄️ Data Management

### Data Storage

The application uses **localStorage** for data persistence:

- **Location**: Browser's localStorage
- **Automatic Backup**: Timestamped backups created
- **Session Continuity**: Data persists across browser sessions
- **Import/Export**: Excel file support for bulk operations

### Data Structure

```javascript
// localStorage keys used by the application
{
  "employees": [...],           // Employee records
  "workstations": [...],        // Workstation data
  "floorPdfMaps": {...},       // PDF floor plan mappings
  "moveRequests": [...],        // Move planning data
  "dgspace_user": {...},       // Current user session
  "theme": "light|dark"        // Theme preference
}
```

### Data Import/Export

#### Excel Import
1. Navigate to Employee Management or Workstations
2. Click "Import from Excel"
3. Select your Excel file
4. Map columns to system fields
5. Review and confirm import

#### Excel Export
1. Navigate to any data view (Employees, Workstations, Reports)
2. Click "Export to Excel"
3. File downloads automatically with current data

### Data Backup & Recovery

#### Manual Backup
```javascript
// In browser console
const backup = {
  employees: JSON.parse(localStorage.getItem('employees') || '[]'),
  workstations: JSON.parse(localStorage.getItem('workstations') || '[]'),
  // ... other data
};
console.log('Backup data:', backup);
```

#### Clear All Data
```javascript
// In browser console (use with caution)
localStorage.clear();
location.reload();
```

## 🎨 UI Customization

### Theme System

The application supports light and dark themes:

#### CSS Variables
```css
:root {
  --primary-500: #00AABE;
  --secondary-500: #116984;
  --accent-500: #14BEC8;
  /* ... more variables */
}

.dark {
  --primary-500: #14BEC8;
  /* ... dark theme overrides */
}
```

#### Component Styling
```typescript
// Using Tailwind classes with theme support
<div className="bg-white dark:bg-neutral-800 text-gray-900 dark:text-white">
  Content adapts to theme
</div>
```

### Responsive Design

The application is mobile-first responsive:

```css
/* Breakpoints */
sm: 640px   /* Mobile landscape */
md: 768px   /* Tablet */
lg: 1024px  /* Desktop */
xl: 1280px  /* Large desktop */
```

## 🔐 Security Configuration

### Authentication Setup

#### Default Users
Located in `src/contexts/AuthContext.tsx`:
```typescript
const SAMPLE_USERS: AuthUser[] = [
  {
    id: '1',
    name: 'John',
    surname: 'Admin',
    email: 'admin@dgspace.com',
    role: 'system-admin',
    // ... other properties
  }
  // ... more users
];
```

#### Adding New Users
```typescript
// Add to SAMPLE_USERS array
{
  id: 'unique-id',
  name: 'First Name',
  surname: 'Last Name',
  email: 'email@company.com',
  role: 'role-name',
  status: 'active',
  department: 'Department Name'
}
```

### Role Configuration

#### Permission System
```typescript
const ROLE_PERMISSIONS = {
  'system-admin': [
    'view-dashboard',
    'manage-employees',
    'manage-workstations',
    // ... all permissions
  ],
  'custom-role': [
    'view-dashboard',
    'specific-permission',
    // ... role-specific permissions
  ]
};
```

#### Available Permissions
- `view-dashboard`: Access to main dashboard
- `add-employee`: Can add new employees
- `manage-employees`: Full employee CRUD operations
- `manage-workstations`: Full workstation management
- `view-workstations`: Read-only workstation access
- `view-floor-maps`: Access to floor map visualization
- `view-reports`: Access to analytics and reports
- `manage-moves`: Move planning and execution
- `view-jira-queue`: Access to ticket management
- `system-settings`: System configuration access

## 🧪 Testing Setup

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

### Test Structure

```
src/test/
├── components/          # Component tests
│   ├── Dashboard.test.tsx
│   └── EmployeeManagement.test.tsx
├── contexts/           # Context tests
│   ├── AuthContext.test.ts
│   └── DataContext.test.ts
├── hooks/              # Hook tests
├── reducers/           # Reducer tests
└── utils/              # Utility tests
```

### Writing Tests

```typescript
// Example component test
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import Dashboard from '../components/Dashboard';

describe('Dashboard', () => {
  it('should render dashboard content', () => {
    render(<Dashboard />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });
});
```

## 🚀 Production Deployment

### Build for Production

```bash
# Create production build
npm run build

# Preview production build locally
npm run preview
```

### Deployment Options

#### Static Hosting (Recommended)
The application is fully client-side and can be deployed to:
- **Netlify** (current deployment)
- **Vercel**
- **GitHub Pages**
- **AWS S3 + CloudFront**
- **Any static hosting service**

#### Netlify Deployment
1. Build the project: `npm run build`
2. Upload `dist` folder to Netlify
3. Configure redirects for SPA routing
4. Set environment variables if needed

#### Manual Deployment
```bash
# Build the project
npm run build

# The dist/ folder contains all static files
# Upload contents to your web server
```

### Environment Configuration

#### Production Environment Variables
```env
# Production .env file
VITE_APP_VERSION=2.1.0
VITE_SENTRY_DSN=production_sentry_dsn
VITE_LOGROCKET_APP_ID=production_logrocket_id
```

#### Build Optimization
The build process automatically:
- Minifies JavaScript and CSS
- Optimizes images and assets
- Generates source maps
- Creates service worker (if configured)
- Implements tree shaking

## 🔧 Troubleshooting

### Common Issues

#### 1. Dependencies Installation Failed
```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

#### 2. Development Server Won't Start
```bash
# Check if port 5173 is in use
lsof -i :5173

# Use different port
npm run dev -- --port 3000
```

#### 3. Build Errors
```bash
# Check TypeScript errors
npm run typecheck

# Check linting issues
npm run lint
```

#### 4. Data Not Persisting
- Check browser localStorage quota
- Verify localStorage is enabled
- Clear browser cache and try again

#### 5. Theme Not Working
- Check if CSS classes are loading
- Verify Tailwind CSS configuration
- Clear browser cache

### Performance Issues

#### 1. Slow Loading
- Check bundle size: `npm run build -- --analyze`
- Implement lazy loading for large components
- Optimize images and assets

#### 2. Memory Issues
- Clear localStorage: `localStorage.clear()`
- Check for memory leaks in components
- Use React DevTools Profiler

### Browser Compatibility

#### Supported Browsers
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

#### Polyfills (if needed)
```bash
# Install polyfills for older browsers
npm install --save core-js regenerator-runtime
```

## 📞 Support & Resources

### Documentation
- **Project Overview**: `/docs/PROJECT_OVERVIEW.md`
- **Architecture Guide**: `/docs/ARCHITECTURE.md`
- **API Reference**: `/docs/API_REFERENCE.md`
- **User Guide**: `/docs/USER_GUIDE.md`

### Development Resources
- **React Documentation**: https://react.dev
- **TypeScript Handbook**: https://www.typescriptlang.org/docs
- **Tailwind CSS**: https://tailwindcss.com/docs
- **Vite Guide**: https://vitejs.dev/guide

### Community & Support
- Check existing issues in project repository
- Review component comments for implementation details
- Use demo credentials for testing features
- Verify data persistence functionality

---

**Ready to start developing!** 🎉

Follow this guide step by step, and you'll have a fully functional DGSpace Management System running locally. The system is designed to be developer-friendly with comprehensive documentation and clear code structure.