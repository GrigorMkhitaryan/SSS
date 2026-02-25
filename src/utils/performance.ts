/**
 * Performance Optimization Utilities
 * Tools for monitoring and optimizing application performance
 */

/**
 * Performance monitor class
 */
export class PerformanceMonitor {
  private static instance: PerformanceMonitor;
  private metrics: Map<string, number[]> = new Map();
  private maxMetricsPerOperation = 50; // Reduced from 100 for better memory usage

  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor();
    }
    return PerformanceMonitor.instance;
  }

  /**
   * Start timing an operation
   */
  startTiming(operationName: string): () => void {
    if (!operationName || typeof operationName !== 'string') {
      console.warn('Invalid operation name for performance timing');
      return () => {};
    }
    
    let startTime: number;
    try {
      startTime = performance.now();
    } catch (error) {
      console.warn('Performance.now() not available:', error);
      startTime = Date.now();
    }
    
    return () => {
      let endTime: number;
      try {
        endTime = performance.now();
      } catch (error) {
        endTime = Date.now();
      }
      const duration = endTime - startTime;
      
      if (!this.metrics.has(operationName)) {
        this.metrics.set(operationName, []);
      }
      
      const measurements = this.metrics.get(operationName)!;
      measurements.push(duration);
      
      // Keep only last 50 measurements for better memory usage
      if (measurements.length > this.maxMetricsPerOperation) {
        measurements.splice(0, measurements.length - this.maxMetricsPerOperation);
      }
      
      // Only log slow operations to reduce console noise
      if (duration > 100) {
        console.log(`⏱️ SLOW: ${operationName}: ${duration.toFixed(2)}ms`);
      }
    };
  }

  /**
   * Get average timing for an operation
   */
  getAverageTiming(operationName: string): number {
    if (!operationName || typeof operationName !== 'string') {
      return 0;
    }
    
    const measurements = this.metrics.get(operationName);
    if (!measurements || measurements.length === 0) return 0;
    
    const sum = measurements.reduce((a, b) => a + b, 0);
    return sum / measurements.length;
  }

  /**
   * Get performance summary for debugging
   */
  getPerformanceSummary(): { 
    totalOperations: number; 
    slowOperations: Array<{ name: string; avgTime: number; count: number }>;
    memoryUsage: number;
  } {
    const summary = this.getMetricsSummary();
    const slowOperations = Object.entries(summary)
      .filter(([_, metrics]) => metrics.avg > 100)
      .map(([name, metrics]) => ({ name, avgTime: metrics.avg, count: metrics.count }))
      .sort((a, b) => b.avgTime - a.avgTime);

    return {
      totalOperations: Object.keys(summary).length,
      slowOperations,
      memoryUsage: this.metrics.size
    };
  }

  /**
   * Clear all metrics
   */
  clearMetrics(): void {
    this.metrics.clear();
    console.log('🧹 Performance metrics cleared');
  }

  /**
   * Get all metrics summary
   */
  getMetricsSummary(): Record<string, { avg: number; count: number; latest: number }> {
    const summary: Record<string, { avg: number; count: number; latest: number }> = {};
    
    this.metrics.forEach((measurements, operationName) => {
      const avg = measurements.reduce((a, b) => a + b, 0) / measurements.length;
      summary[operationName] = {
        avg: parseFloat(avg.toFixed(2)),
        count: measurements.length,
        latest: parseFloat(measurements[measurements.length - 1]?.toFixed(2) || '0')
      };
    });
    
    return summary;
  }
}

/**
 * Debounce utility
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(null, args), wait);
  };
}

/**
 * Throttle utility
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;
  
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func.apply(null, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

/**
 * Memory usage monitor
 */
export const memoryMonitor = {
  /**
   * Get current memory usage (if available)
   */
  getCurrentUsage(): { used?: number; total?: number; percentage?: number } {
    try {
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        return {
          used: memory.usedJSHeapSize,
          total: memory.totalJSHeapSize,
          percentage: Math.round((memory.usedJSHeapSize / memory.totalJSHeapSize) * 100)
        };
      }
    } catch (error) {
      console.warn('Memory monitoring not available:', error);
    }
    
    return {};
  },

  /**
   * Check if memory usage is high
   */
  isMemoryUsageHigh(): boolean {
    const usage = this.getCurrentUsage();
    return usage.percentage ? usage.percentage > 80 : false;
  }
};

/**
 * Cache performance utilities
 */
export const cachePerformance = {
  /**
   * Measure cache hit ratio
   */
  measureCacheHit(cacheName: string, hit: boolean): void {
    try {
      if (!cacheName || typeof cacheName !== 'string') {
        console.warn('Invalid cache name for performance measurement');
        return;
      }
      
      const key = `dgspace_cache_${cacheName}`;
      const stats = JSON.parse(localStorage.getItem(key) || '{"hits": 0, "misses": 0}');
      
      if (hit) {
        stats.hits++;
      } else {
        stats.misses++;
      }
      
      localStorage.setItem(key, JSON.stringify(stats));
    } catch (error) {
      console.warn('Cache performance measurement failed:', error);
    }
  },

  /**
   * Get cache statistics
   */
  getCacheStats(cacheName: string): { hits: number; misses: number; ratio: number } {
    try {
      if (!cacheName || typeof cacheName !== 'string') {
        return { hits: 0, misses: 0, ratio: 0 };
      }
      
      const key = `dgspace_cache_${cacheName}`;
      const stats = JSON.parse(localStorage.getItem(key) || '{"hits": 0, "misses": 0}');
      const total = stats.hits + stats.misses;
      
      return {
        hits: stats.hits,
        misses: stats.misses,
        ratio: total > 0 ? Math.round((stats.hits / total) * 100) : 0
      };
    } catch (error) {
      console.warn('Cache stats retrieval failed:', error);
      return { hits: 0, misses: 0, ratio: 0 };
    }
  },

  /**
   * Clear cache statistics and performance metrics
   */
  clearCacheStats(): void {
    try {
      // Clear performance-related cache entries
      const performanceKeys = Object.keys(localStorage).filter(key => 
        key.startsWith('dgspace_cache_') || 
        key.startsWith('dgspace_perf_')
      );
      performanceKeys.forEach(key => localStorage.removeItem(key));
      
      // Clear in-memory metrics
      PerformanceMonitor.getInstance().clearMetrics();
      
      console.log(`✅ Cleared ${performanceKeys.length} performance cache entries`);
    } catch (error) {
      console.warn('Cache stats clearing failed:', error);
    }
  }
};

/**
 * Component performance helpers
 */
export const componentPerformance = {
  /**
   * Wrap component with performance monitoring
   */
  withPerformanceMonitoring<P extends object>(
    Component: React.ComponentType<P>,
    componentName: string
  ) {
    return React.memo((props: P) => {
      const stopTiming = PerformanceMonitor.getInstance().startTiming(`render_${componentName}`);
      
      React.useEffect(() => {
        stopTiming();
      });
      
      return React.createElement(Component, props);
    });
  }
};