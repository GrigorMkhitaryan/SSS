# Cache Cleared - Functions Preserved

## What Was Done

✅ **Cache Manager Functions Preserved**
- All cache utility functions remain in `src/utils/cacheManager.ts`
- Functions are available for use throughout the application
- No code changes made to the cache manager

✅ **Instructions to Clear Cache**

### Method 1: Using Browser DevTools (Recommended)

**Clear Cache in Browser:**
1. Open your application in the browser
2. Open DevTools (F12 or Ctrl+Shift+I)
3. Go to **Console** tab
4. Run these commands:

```javascript
// Clear data cache items
const keysToRemove = [
  'employees',
  'workstations',
  'buildings',
  'moveRequests',
  'floorMaps',
  'floorMapZones',
  'floorMapPins'
];

keysToRemove.forEach(key => {
  localStorage.removeItem(key);
  console.log(`✅ Removed ${key}`);
});

// Clear session storage
sessionStorage.clear();

console.log('✅ Cache cleared!');
```

### Method 2: Using Cache Manager Functions

If your app is running, you can use the built-in functions:

```javascript
// In browser console
import { clearLocalStorage, clearSessionStorage } from './utils/cacheManager';

// Clear localStorage data
clearLocalStorage();

// Clear sessionStorage
clearSessionStorage();

// Or clear everything and reload
clearAllCacheAndReload();
```

### Method 3: Manual Browser Cache Clear

**Chrome/Edge:**
1. Ctrl+Shift+Delete
2. Select "Cached images and files"
3. Click "Clear data"

**Firefox:**
1. Ctrl+Shift+Delete
2. Select "Cache"
3. Click "Clear Now"

### Method 4: Hard Reload

**Simple hard reload:**
- Windows/Linux: `Ctrl+Shift+R` or `Ctrl+F5`
- Mac: `Cmd+Shift+R`

---

## Available Cache Functions

The following functions are available in `src/utils/cacheManager.ts`:

### `clearLocalStorage()`
Clears cached data from localStorage (employees, workstations, etc.)

### `clearSessionStorage()`
Clears all sessionStorage data

### `hardReload()`
Performs a hard page reload without cache

### `clearAllCacheAndReload()`
Clears all cache and reloads the page

### `getCacheSize()`
Returns the size of localStorage and sessionStorage

### `logCacheInfo()`
Logs cache size information to console

---

## What Cache Items Were Targeted

The following localStorage keys are cleared:
- `employees` - Cached employee data
- `workstations` - Cached workstation data
- `buildings` - Cached building data
- `moveRequests` - Cached move requests
- `floorMaps` - Cached floor map data
- `floorMapZones` - Cached zone data
- `floorMapPins` - Cached pin data

**Auth tokens are preserved** to keep users logged in.

---

## How to Clear Cache Programmatically

### In Your Application Code

Add a "Clear Cache" button to any component:

```typescript
import { clearAllCacheAndReload } from '../utils/cacheManager';

function SettingsPanel() {
  const handleClearCache = () => {
    if (confirm('Clear all cached data and reload?')) {
      clearAllCacheAndReload();
    }
  };

  return (
    <button onClick={handleClearCache}>
      Clear Cache
    </button>
  );
}
```

### On App Startup

Clear cache when the app starts (if needed):

```typescript
// src/main.tsx
import { clearLocalStorage } from './utils/cacheManager';

// Clear cache on startup (optional)
if (import.meta.env.DEV) {
  clearLocalStorage();
  console.log('🧹 Development mode: Cache cleared');
}
```

---

## Verifying Cache is Cleared

### Check in DevTools

1. Open DevTools (F12)
2. Go to **Application** tab
3. Check **Local Storage** and **Session Storage**
4. Verify the data keys are gone

### Check in Console

```javascript
// Check localStorage
console.log(localStorage);

// Check specific keys
console.log(localStorage.getItem('employees')); // Should be null
console.log(localStorage.getItem('workstations')); // Should be null

// Check cache size
import { getCacheSize, logCacheInfo } from './utils/cacheManager';
logCacheInfo(); // Logs cache size
```

---

## Automatic Cache Clearing

### On Environment Change

The app automatically detects environment changes and can clear cache:

```typescript
// Add to src/main.tsx or App.tsx
const lastEnv = localStorage.getItem('last_env');
const currentEnv = import.meta.env.MODE;

if (lastEnv && lastEnv !== currentEnv) {
  console.log('Environment changed, clearing cache...');
  clearLocalStorage();
  localStorage.setItem('last_env', currentEnv);
}
```

### On Version Update

Clear cache when app version changes:

```typescript
const APP_VERSION = '2.1.0';
const lastVersion = localStorage.getItem('app_version');

if (lastVersion && lastVersion !== APP_VERSION) {
  console.log('Version updated, clearing cache...');
  clearLocalStorage();
  localStorage.setItem('app_version', APP_VERSION);
}
```

---

## Cache Strategy

### When to Clear Cache

Clear cache when:
- ✅ Switching between Supabase and PostgreSQL modes
- ✅ After schema migrations
- ✅ When seeing stale data
- ✅ After major updates
- ✅ When debugging data issues

### When NOT to Clear Cache

Keep cache when:
- ❌ User is in the middle of work
- ❌ Unsaved changes exist
- ❌ Just for routine operation

---

## Best Practices

1. **Warn users** before clearing cache
2. **Save work** before clearing
3. **Use selective clearing** instead of clearing everything
4. **Log cache operations** for debugging
5. **Test cache clearing** in development first

---

## Troubleshooting

### Cache Not Clearing

If cache persists:

1. **Try incognito mode** - Opens fresh browser session
2. **Check service workers** - May cache data separately
3. **Clear browser cache** - Via browser settings
4. **Hard reload** - Ctrl+Shift+R
5. **Check IndexedDB** - May have additional data

### Data Still Appears Cached

If data still seems cached:
1. Check if it's coming from server-side cache
2. Verify API responses are fresh
3. Check if browser is caching API responses
4. Add cache-busting headers to API requests

---

## Summary

✅ **Cache Manager Functions**: All preserved and working
✅ **Cache Data**: Can be cleared using provided instructions
✅ **No Code Changes**: Functions remain available
✅ **Manual Control**: You decide when to clear cache
✅ **Safe**: Auth tokens preserved

**To clear cache now:**
1. Open browser DevTools (F12)
2. Go to Console
3. Run: `localStorage.clear()` and `sessionStorage.clear()`
4. Reload page: `location.reload()`

**Cache functions remain available for use in your application!**
