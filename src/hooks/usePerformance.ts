/**
 * Performance Monitoring Hook
 * Provides performance monitoring capabilities for components
 */
import { useEffect, useCallback, useRef } from 'react';
import { PerformanceMonitor } from '../utils/performance';

interface UsePerformanceOptions {
  componentName: string;
  trackRender?: boolean;
  trackMount?: boolean;
  trackUnmount?: boolean;
}

export const usePerformance = (options: UsePerformanceOptions) => {
  // Validate options
  if (!options?.componentName || typeof options.componentName !== 'string') {
    console.warn('usePerformance: Invalid component name provided');
    return {
      measureOperation: () => () => {},
      getComponentMetrics: () => ({}),
      renderCount: 0
    };
  }
  
  const monitor = PerformanceMonitor.getInstance();
  const mountTimeRef = useRef<number>();
  const renderCountRef = useRef<number>(0);

  // Track component mount
  useEffect(() => {
    if (options.trackMount) {
      mountTimeRef.current = performance.now();
      console.log(`🔄 ${options.componentName} mounted`);
    }

    return () => {
      if (options.trackUnmount && mountTimeRef.current) {
        const unmountTime = performance.now();
        const lifespan = unmountTime - mountTimeRef.current;
        console.log(`🔚 ${options.componentName} unmounted after ${lifespan.toFixed(2)}ms`);
      }
    };
  }, [options.componentName, options.trackMount, options.trackUnmount]);

  // Track renders
  useEffect(() => {
    if (options.trackRender) {
      renderCountRef.current++;
      console.log(`🎨 ${options.componentName} render #${renderCountRef.current}`);
    }
  });

  // Performance measurement functions
  const measureOperation = useCallback((operationName: string) => {
    if (!operationName || typeof operationName !== 'string') {
      console.warn('Invalid operation name for performance measurement');
      return () => {};
    }
    return monitor.startTiming(`${options.componentName}_${operationName}`);
  }, [monitor, options.componentName]);

  const getComponentMetrics = useCallback(() => {
    try {
      const summary = monitor.getMetricsSummary();
      const componentMetrics: Record<string, any> = {};
      
      Object.entries(summary).forEach(([key, value]) => {
        if (key.startsWith(options.componentName)) {
          componentMetrics[key] = value;
        }
      });
      
      return componentMetrics;
    } catch (error) {
      console.warn('Error getting component metrics:', error);
      return {};
    }
  }, [monitor, options.componentName]);

  return {
    measureOperation,
    getComponentMetrics,
    renderCount: renderCountRef.current
  };
};