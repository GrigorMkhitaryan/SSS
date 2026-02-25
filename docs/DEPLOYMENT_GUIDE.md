# DGSpace Management System - Deployment Guide

## 🚀 Deployment Overview

DGSpace is a client-side React application that can be deployed to any static hosting service. This guide covers various deployment options, from simple static hosting to enterprise-grade deployments.

## 📋 Pre-Deployment Checklist

### ✅ Code Preparation
- [ ] All features tested and working
- [ ] TypeScript compilation successful (`npm run typecheck`)
- [ ] Linting passes (`npm run lint`)
- [ ] Tests passing (`npm test`)
- [ ] Production build successful (`npm run build`)

### ✅ Environment Configuration
- [ ] Environment variables configured (if using optional services)
- [ ] Theme and branding customized
- [ ] User roles and permissions configured
- [ ] Sample data reviewed and updated

### ✅ Performance Optimization
- [ ] Bundle size analyzed and optimized
- [ ] Images and assets optimized
- [ ] Lazy loading implemented
- [ ] Caching strategies configured

## 🏗️ Build Process

### Development Build
```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

### Production Build
```bash
# Create optimized production build
npm run build

# Preview production build locally
npm run preview
```

### Build Output
```
dist/
├── index.html              # Main HTML file
├── assets/
│   ├── index-[hash].js     # Main JavaScript bundle
│   ├── index-[hash].css    # Compiled CSS
│   └── pdf.worker.min-[hash].js  # PDF.js worker
├── vite.svg               # Favicon
└── _redirects             # Netlify redirects (if applicable)
```

## 🌐 Deployment Options

### 1. Netlify (Recommended - Current Deployment)

#### Automatic Deployment
1. **Connect Repository**:
   - Link your Git repository to Netlify
   - Configure build settings:
     - Build command: `npm run build`
     - Publish directory: `dist`

2. **Environment Variables** (Optional):
   ```
   VITE_SENTRY_DSN=your_sentry_dsn
   VITE_LOGROCKET_APP_ID=your_logrocket_id
   VITE_APP_VERSION=2.1.0
   ```

3. **Deploy Settings**:
   ```toml
   # netlify.toml
   [build]
     command = "npm run build"
     publish = "dist"
   
   [[redirects]]
     from = "/*"
     to = "/index.html"
     status = 200
   ```

#### Manual Deployment
```bash
# Build the project
npm run build

# Install Netlify CLI
npm install -g netlify-cli

# Deploy to Netlify
netlify deploy --prod --dir=dist
```

### 2. Vercel

#### Automatic Deployment
1. **Import Project**: Connect your Git repository
2. **Configure Build**:
   - Framework Preset: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`

#### Manual Deployment
```bash
# Install Vercel CLI
npm install -g vercel

# Build and deploy
npm run build
vercel --prod
```

#### Configuration File
```json
// vercel.json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

### 3. GitHub Pages

#### Setup GitHub Actions
```yaml
# .github/workflows/deploy.yml
name: Deploy to GitHub Pages

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Build
        run: npm run build
      
      - name: Deploy to GitHub Pages
        uses: peaceiris/actions-gh-pages@v3
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./dist
```

#### Manual Deployment
```bash
# Build the project
npm run build

# Install gh-pages
npm install -g gh-pages

# Deploy to GitHub Pages
gh-pages -d dist
```

### 4. AWS S3 + CloudFront

#### S3 Setup
```bash
# Install AWS CLI
aws configure

# Create S3 bucket
aws s3 mb s3://your-dgspace-bucket

# Enable static website hosting
aws s3 website s3://your-dgspace-bucket \
  --index-document index.html \
  --error-document index.html

# Upload files
npm run build
aws s3 sync dist/ s3://your-dgspace-bucket --delete
```

#### CloudFront Configuration
```json
{
  "Origins": [{
    "DomainName": "your-dgspace-bucket.s3.amazonaws.com",
    "Id": "S3-your-dgspace-bucket",
    "S3OriginConfig": {
      "OriginAccessIdentity": ""
    }
  }],
  "DefaultCacheBehavior": {
    "TargetOriginId": "S3-your-dgspace-bucket",
    "ViewerProtocolPolicy": "redirect-to-https",
    "Compress": true
  },
  "CustomErrorResponses": [{
    "ErrorCode": 404,
    "ResponseCode": 200,
    "ResponsePagePath": "/index.html"
  }]
}
```

### 5. Docker Deployment

#### Dockerfile
```dockerfile
# Build stage
FROM node:18-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

# Production stage
FROM nginx:alpine

# Copy built assets
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

#### nginx.conf
```nginx
events {
    worker_connections 1024;
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;

    server {
        listen 80;
        server_name localhost;
        root /usr/share/nginx/html;
        index index.html;

        # Handle client-side routing
        location / {
            try_files $uri $uri/ /index.html;
        }

        # Cache static assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }

        # Security headers
        add_header X-Frame-Options "SAMEORIGIN" always;
        add_header X-Content-Type-Options "nosniff" always;
        add_header X-XSS-Protection "1; mode=block" always;
    }
}
```

#### Docker Commands
```bash
# Build Docker image
docker build -t dgspace-app .

# Run container
docker run -p 80:80 dgspace-app

# Docker Compose
docker-compose up -d
```

#### docker-compose.yml
```yaml
version: '3.8'
services:
  dgspace:
    build: .
    ports:
      - "80:80"
    restart: unless-stopped
    environment:
      - NODE_ENV=production
```

## 🔧 Environment Configuration

### Environment Variables

#### Development (.env.development)
```env
VITE_APP_VERSION=2.1.0-dev
VITE_SENTRY_DSN=
VITE_LOGROCKET_APP_ID=
```

#### Production (.env.production)
```env
VITE_APP_VERSION=2.1.0
VITE_SENTRY_DSN=https://your-sentry-dsn@sentry.io/project
VITE_LOGROCKET_APP_ID=your-logrocket-app-id
```

### Build Configuration

#### vite.config.ts (Production Optimizations)
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020',
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          charts: ['recharts'],
          pdf: ['react-pdf', 'pdfjs-dist']
        }
      }
    }
  },
  server: {
    port: 5173,
    host: true
  }
});
```

## 🔒 Security Configuration

### Content Security Policy (CSP)

#### HTML Meta Tag
```html
<meta http-equiv="Content-Security-Policy" content="
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval';
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  img-src 'self' data: blob:;
  connect-src 'self' https://api.sentry.io;
">
```

#### Nginx Headers
```nginx
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;";
add_header X-Frame-Options "SAMEORIGIN";
add_header X-Content-Type-Options "nosniff";
add_header X-XSS-Protection "1; mode=block";
add_header Referrer-Policy "strict-origin-when-cross-origin";
```

### HTTPS Configuration

#### Netlify
```toml
# netlify.toml
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "SAMEORIGIN"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"
    Strict-Transport-Security = "max-age=31536000; includeSubDomains"
```

#### Cloudflare
- Enable "Always Use HTTPS"
- Configure SSL/TLS encryption mode to "Full (strict)"
- Enable HSTS (HTTP Strict Transport Security)

## 📊 Performance Optimization

### Bundle Analysis

```bash
# Analyze bundle size
npm run build -- --analyze

# Or use webpack-bundle-analyzer
npm install -g webpack-bundle-analyzer
npx vite-bundle-analyzer dist/assets/*.js
```

### Optimization Strategies

#### Code Splitting
```typescript
// Lazy load components
const Dashboard = lazy(() => import('./components/Dashboard'));
const FloorMap = lazy(() => import('./components/FloorMap'));

// Dynamic imports for large libraries
const loadChartLibrary = () => import('recharts');
```

#### Asset Optimization
```typescript
// vite.config.ts
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name.split('.');
          const ext = info[info.length - 1];
          if (/png|jpe?g|svg|gif|tiff|bmp|ico/i.test(ext)) {
            return `assets/images/[name]-[hash][extname]`;
          }
          return `assets/[name]-[hash][extname]`;
        }
      }
    }
  }
});
```

### Caching Strategy

#### Service Worker (Optional)
```javascript
// sw.js
const CACHE_NAME = 'dgspace-v2.1.0';
const urlsToCache = [
  '/',
  '/static/js/bundle.js',
  '/static/css/main.css'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        return response || fetch(event.request);
      })
  );
});
```

## 🔍 Monitoring and Analytics

### Error Monitoring (Sentry)

#### Setup
```typescript
// src/sentry.ts
import * as Sentry from '@sentry/react';

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    release: import.meta.env.VITE_APP_VERSION,
    integrations: [
      new Sentry.BrowserTracing(),
      new Sentry.Replay()
    ],
    tracesSampleRate: 0.1,
    replaysSessionSampleRate: 0.1
  });
}
```

### Session Recording (LogRocket)

#### Setup
```typescript
// src/logrocket.ts
import LogRocket from 'logrocket';

if (import.meta.env.VITE_LOGROCKET_APP_ID) {
  LogRocket.init(import.meta.env.VITE_LOGROCKET_APP_ID, {
    release: import.meta.env.VITE_APP_VERSION,
    console: {
      shouldAggregateConsoleErrors: true
    }
  });
}
```

### Performance Monitoring

#### Web Vitals
```typescript
// src/vitals.ts
import { getCLS, getFID, getFCP, getLCP, getTTFB } from 'web-vitals';

function sendToAnalytics(metric: any) {
  // Send to your analytics service
  console.log(metric);
}

getCLS(sendToAnalytics);
getFID(sendToAnalytics);
getFCP(sendToAnalytics);
getLCP(sendToAnalytics);
getTTFB(sendToAnalytics);
```

## 🧪 Testing in Production

### Smoke Tests

```bash
# Test critical paths after deployment
curl -f https://your-domain.com/
curl -f https://your-domain.com/dashboard
curl -f https://your-domain.com/employees
```

### Health Check Endpoint

```typescript
// Add to your application
const healthCheck = {
  status: 'healthy',
  version: import.meta.env.VITE_APP_VERSION,
  timestamp: new Date().toISOString(),
  services: {
    localStorage: typeof Storage !== 'undefined',
    pdfWorker: typeof Worker !== 'undefined'
  }
};
```

## 🔄 CI/CD Pipeline

### GitHub Actions Example

```yaml
name: Deploy DGSpace

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm test
      
      - name: Type check
        run: npm run typecheck
      
      - name: Lint
        run: npm run lint

  build:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Build
        run: npm run build
        env:
          VITE_SENTRY_DSN: ${{ secrets.SENTRY_DSN }}
          VITE_LOGROCKET_APP_ID: ${{ secrets.LOGROCKET_APP_ID }}
          VITE_APP_VERSION: ${{ github.sha }}
      
      - name: Upload build artifacts
        uses: actions/upload-artifact@v3
        with:
          name: dist
          path: dist/

  deploy:
    needs: build
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - name: Download build artifacts
        uses: actions/download-artifact@v3
        with:
          name: dist
          path: dist/
      
      - name: Deploy to Netlify
        uses: netlify/actions/cli@master
        with:
          args: deploy --prod --dir=dist
        env:
          NETLIFY_SITE_ID: ${{ secrets.NETLIFY_SITE_ID }}
          NETLIFY_AUTH_TOKEN: ${{ secrets.NETLIFY_AUTH_TOKEN }}
```

## 🚨 Troubleshooting Deployment Issues

### Common Issues

#### 1. Build Failures
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install

# Check for TypeScript errors
npm run typecheck

# Check for linting issues
npm run lint
```

#### 2. Routing Issues (404 on Refresh)
```nginx
# Nginx configuration
location / {
    try_files $uri $uri/ /index.html;
}
```

```toml
# Netlify _redirects
/*    /index.html   200
```

#### 3. Environment Variables Not Working
```bash
# Ensure variables start with VITE_
VITE_API_URL=https://api.example.com

# Check build logs for variable substitution
npm run build -- --debug
```

#### 4. Large Bundle Size
```bash
# Analyze bundle
npm run build -- --analyze

# Check for duplicate dependencies
npm ls --depth=0

# Implement code splitting
```

#### 5. Performance Issues
```bash
# Enable source maps for debugging
npm run build -- --sourcemap

# Check for memory leaks
# Use browser dev tools Performance tab
```

### Rollback Strategy

#### Quick Rollback
```bash
# Netlify
netlify rollback

# Vercel
vercel rollback [deployment-url]

# Manual rollback
git revert HEAD
git push origin main
```

## 📋 Post-Deployment Checklist

### ✅ Functional Testing
- [ ] Login functionality works
- [ ] All navigation links work
- [ ] Data persistence works (localStorage)
- [ ] Import/export functionality works
- [ ] Theme switching works
- [ ] Responsive design works on mobile

### ✅ Performance Testing
- [ ] Page load times acceptable (<3s)
- [ ] Bundle size optimized
- [ ] Images optimized
- [ ] Caching headers configured

### ✅ Security Testing
- [ ] HTTPS enabled
- [ ] Security headers configured
- [ ] No sensitive data exposed
- [ ] CSP configured (if applicable)

### ✅ Monitoring Setup
- [ ] Error monitoring active
- [ ] Performance monitoring active
- [ ] Analytics configured
- [ ] Health checks working

---

## 🎉 Deployment Complete!

Your DGSpace Management System is now successfully deployed and ready for production use. Remember to:

1. **Monitor performance** and error rates
2. **Keep dependencies updated** regularly
3. **Backup deployment configurations**
4. **Document any customizations** made
5. **Plan for regular updates** and maintenance

For ongoing support and maintenance, refer to the other documentation files in the `/docs` folder.

**Happy deploying!** 🚀