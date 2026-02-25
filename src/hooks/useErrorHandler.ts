/**
 * Error Handling Hook
 * Provides optimized centralized error handling for components
 */
import { useState, useCallback } from 'react';
import { ErrorHandler, type AppError } from '../utils/errorHandler';

interface UseErrorHandlerReturn {
  error: AppError | null;
  clearError: () => void;
  handleError: (error: Error, context?: { component?: string; action?: string }) => AppError;
  isError: boolean;
}

export const useErrorHandler = (componentName?: string): UseErrorHandlerReturn => {
  const [error, setError] = useState<AppError | null>(null);

  const handleError = useCallback((error: Error, context?: { action?: string }): AppError => {
    if (!error) {
      const fallbackError = new Error('Unknown error occurred');
      return ErrorHandler.getInstance().handleError(fallbackError, {
        component: componentName,
        ...context
      });
    }

    const appError = ErrorHandler.getInstance().handleError(error, {
      component: componentName,
      ...context
    });
    
    setError(appError);
    return appError;
  }, [componentName]);

  const clearError = useCallback(() => {
    setError(null);
    
    // Clear component-specific errors from error handler
    if (componentName) {
      ErrorHandler.getInstance().clearErrors(componentName);
    }
  }, []);

  return {
    error,
    clearError,
    handleError,
    isError: error !== null
  };
};