/**
 * Cache Manager Utility
 * Provides functions to clear browser cache and force data refresh
 */

/**
 * Clear all localStorage data
 */
export const clearLocalStorage = (): void => {
  try {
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
      try {
        localStorage.removeItem(key);
        console.log(`✅ Removed ${key} from localStorage`);
      } catch (error) {
        console.warn(`⚠️ Failed to remove ${key}:`, error);
      }
    });

    console.log('🧹 localStorage cleared successfully');
  } catch (error) {
    console.error('❌ Error clearing localStorage:', error);
    throw error;
  }
};

/**
 * Clear sessionStorage data
 */
export const clearSessionStorage = (): void => {
  try {
    sessionStorage.clear();
    console.log('🧹 sessionStorage cleared successfully');
  } catch (error) {
    console.error('❌ Error clearing sessionStorage:', error);
    throw error;
  }
};

/**
 * Force reload the page without cache
 */
export const hardReload = (): void => {
  console.log('🔄 Performing hard reload...');
  window.location.reload();
};

/**
 * Clear all browser cache and reload
 */
export const clearAllCacheAndReload = (): void => {
  try {
    clearLocalStorage();
    clearSessionStorage();
    console.log('🔄 Cache cleared, reloading page...');
    setTimeout(() => {
      hardReload();
    }, 100);
  } catch (error) {
    console.error('❌ Error during cache clear and reload:', error);
    throw error;
  }
};

/**
 * Get cache size estimate
 */
export const getCacheSize = (): { localStorage: number; sessionStorage: number } => {
  let localStorageSize = 0;
  let sessionStorageSize = 0;

  try {
    for (let key in localStorage) {
      if (localStorage.hasOwnProperty(key)) {
        localStorageSize += localStorage[key].length + key.length;
      }
    }
  } catch (error) {
    console.warn('Could not calculate localStorage size:', error);
  }

  try {
    for (let key in sessionStorage) {
      if (sessionStorage.hasOwnProperty(key)) {
        sessionStorageSize += sessionStorage[key].length + key.length;
      }
    }
  } catch (error) {
    console.warn('Could not calculate sessionStorage size:', error);
  }

  return {
    localStorage: localStorageSize,
    sessionStorage: sessionStorageSize
  };
};

/**
 * Log cache information
 */
export const logCacheInfo = (): void => {
  const size = getCacheSize();
  console.log('📊 Cache Info:');
  console.log(`  localStorage: ${(size.localStorage / 1024).toFixed(2)} KB`);
  console.log(`  sessionStorage: ${(size.sessionStorage / 1024).toFixed(2)} KB`);
  console.log(`  Total: ${((size.localStorage + size.sessionStorage) / 1024).toFixed(2)} KB`);
};
