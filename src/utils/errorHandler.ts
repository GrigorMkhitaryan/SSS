/**
 * Enhanced Error Handling Utilities
 * Centralized error handling with improved performance and reliability
 */

export interface AppError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
  userId?: string;
  component?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export const ERROR_CODES = {
  // Authentication errors
  AUTH_INVALID_CREDENTIALS: 'AUTH_INVALID_CREDENTIALS',
  AUTH_SESSION_EXPIRED: 'AUTH_SESSION_EXPIRED',
  AUTH_PERMISSION_DENIED: 'AUTH_PERMISSION_DENIED',
  
  // Data errors
  DATA_NOT_FOUND: 'DATA_NOT_FOUND',
  DATA_VALIDATION_FAILED: 'DATA_VALIDATION_FAILED',
  DATA_DUPLICATE_KEY: 'DATA_DUPLICATE_KEY',
  DATA_STORAGE_FAILED: 'DATA_STORAGE_FAILED',
  
  // Network errors
  NETWORK_CONNECTION_FAILED: 'NETWORK_CONNECTION_FAILED',
  NETWORK_TIMEOUT: 'NETWORK_TIMEOUT',
  
  // System errors
  SYSTEM_UNKNOWN_ERROR: 'SYSTEM_UNKNOWN_ERROR',
  SYSTEM_CACHE_ERROR: 'SYSTEM_CACHE_ERROR',
  
  // Database errors
  DATABASE_CONNECTION_FAILED: 'DATABASE_CONNECTION_FAILED',
  DATABASE_QUERY_FAILED: 'DATABASE_QUERY_FAILED',
  DATABASE_CONSTRAINT_VIOLATION: 'DATABASE_CONSTRAINT_VIOLATION'
} as const;

/**
 * Enhanced error handler with better performance
 */
export class ErrorHandler {
  private static instance: ErrorHandler;
  private errors: Map<string, AppError[]> = new Map();
  private maxErrorsPerType = 10;

  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  /**
   * Handle and categorize errors
   */
  handleError(error: Error | AppError, context?: {
    component?: string;
    userId?: string;
    action?: string;
  }): AppError {
    // Return if already processed
    if (this.isAppError(error)) {
      return error as AppError;
    }

    const errorMessage = this.extractErrorMessage(error);
    const errorCode = this.determineErrorCode(error, errorMessage);
    const severity = this.determineSeverity(errorCode, errorMessage);
    
    const appError: AppError = {
      code: errorCode,
      message: errorMessage,
      details: this.extractErrorDetails(error),
      timestamp: new Date().toISOString(),
      userId: context?.userId,
      component: context?.component,
      severity
    };

    this.storeError(appError);
    this.logError(appError, context);
    this.reportError(appError);

    return appError;
  }

  /**
   * Get errors by component or type
   */
  getErrors(filter?: {
    component?: string;
    severity?: string;
    code?: string;
    limit?: number;
  }): AppError[] {
    const allErrors: AppError[] = [];
    
    this.errors.forEach(errorList => {
      allErrors.push(...errorList);
    });
    
    let filtered = allErrors;
    
    if (filter?.component) {
      filtered = filtered.filter(e => e.component === filter.component);
    }
    if (filter?.severity) {
      filtered = filtered.filter(e => e.severity === filter.severity);
    }
    if (filter?.code) {
      filtered = filtered.filter(e => e.code === filter.code);
    }
    
    // Sort by timestamp (newest first) and limit
    filtered.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    
    return filtered.slice(0, filter?.limit || 50);
  }

  /**
   * Clear errors
   */
  clearErrors(component?: string): { cleared: number } {
    if (component) {
      const componentErrors = this.errors.get(component);
      const clearedCount = componentErrors?.length || 0;
      this.errors.delete(component);
      return { cleared: clearedCount };
    } else {
      const totalCleared = Array.from(this.errors.values())
        .reduce((sum, errors) => sum + errors.length, 0);
      this.errors.clear();
      return { cleared: totalCleared };
    }
  }

  // Private helper methods
  private isAppError(error: any): boolean {
    return error && typeof error === 'object' && 'code' in error && 'timestamp' in error;
  }

  private extractErrorMessage(error: any): string {
    if (!error) return 'Unknown error occurred';
    
    if (typeof error === 'string') return error;
    
    if (error.message) return error.message;
    
    try {
      return error.toString();
    } catch {
      return 'Error extracting message';
    }
  }

  private determineErrorCode(error: any, message: string): string {
    // Check for specific error patterns
    if (message.includes('Invalid login credentials')) {
      return ERROR_CODES.AUTH_INVALID_CREDENTIALS;
    }
    if (message.includes('duplicate key') || message.includes('already exists')) {
      return ERROR_CODES.DATA_DUPLICATE_KEY;
    }
    if (message.includes('not found')) {
      return ERROR_CODES.DATA_NOT_FOUND;
    }
    if (message.includes('timeout') || message.includes('AbortError')) {
      return ERROR_CODES.NETWORK_TIMEOUT;
    }
    if (message.includes('fetch') || message.includes('network')) {
      return ERROR_CODES.NETWORK_CONNECTION_FAILED;
    }
    if (message.includes('constraint') || message.includes('violation')) {
      return ERROR_CODES.DATABASE_CONSTRAINT_VIOLATION;
    }
    
    return ERROR_CODES.SYSTEM_UNKNOWN_ERROR;
  }

  private determineSeverity(code: string, message: string): AppError['severity'] {
    // Critical errors
    if (code === ERROR_CODES.DATABASE_CONNECTION_FAILED ||
        code === ERROR_CODES.AUTH_SESSION_EXPIRED) {
      return 'critical';
    }
    
    // High severity errors
    if (code === ERROR_CODES.AUTH_PERMISSION_DENIED ||
        code === ERROR_CODES.DATA_STORAGE_FAILED) {
      return 'high';
    }
    
    // Medium severity errors
    if (code === ERROR_CODES.DATA_VALIDATION_FAILED ||
        code === ERROR_CODES.NETWORK_TIMEOUT) {
      return 'medium';
    }
    
    // Low severity (expected errors)
    return 'low';
  }

  private extractErrorDetails(error: any): any {
    if (!error) return null;
    
    return {
      stack: error.stack,
      name: error.name,
      cause: error.cause,
      originalError: error
    };
  }

  private storeError(appError: AppError): void {
    const component = appError.component || 'unknown';
    
    if (!this.errors.has(component)) {
      this.errors.set(component, []);
    }
    
    const componentErrors = this.errors.get(component)!;
    componentErrors.unshift(appError); // Add to beginning
    
    // Keep only recent errors
    if (componentErrors.length > this.maxErrorsPerType) {
      componentErrors.splice(this.maxErrorsPerType);
    }
  }

  private logError(appError: AppError, context?: any): void {
    const logLevel = appError.severity === 'critical' || appError.severity === 'high' ? 'error' : 'warn';
    
    console[logLevel](`🚨 ${appError.severity.toUpperCase()}: ${appError.message}`, {
      code: appError.code,
      component: appError.component,
      context
    });
  }

  private reportError(appError: AppError): void {
    try {
      if (typeof window !== 'undefined' && window.Sentry && 
          (appError.severity === 'high' || appError.severity === 'critical')) {
        window.Sentry.captureException(new Error(appError.message), {
          extra: appError.details,
          tags: {
            component: appError.component,
            errorCode: appError.code,
            severity: appError.severity
          }
        });
      }
    } catch (reportError) {
      console.warn('Failed to report error to Sentry:', reportError);
    }
  }
}

/**
 * Async error wrapper
 */
export const asyncErrorHandler = {
  wrap<T extends any[], R>(
    fn: (...args: T) => Promise<R>,
    context?: { component?: string; action?: string }
  ): (...args: T) => Promise<R | null> {
    return async (...args: T): Promise<R | null> => {
      try {
        if (typeof fn !== 'function') {
          throw new Error('Invalid function provided to asyncErrorHandler');
        }
        return await fn(...args);
      } catch (error: any) {
        ErrorHandler.getInstance().handleError(error as Error, context);
        return null;
      }
    };
  },

  handlePromise<T>(
    promise: Promise<T>,
    fallbackValue: T,
    context?: { component?: string; action?: string }
  ): Promise<T> {
    if (!promise || typeof promise.then !== 'function') {
      return Promise.resolve(fallbackValue);
    }
    
    return promise.catch(error => {
      ErrorHandler.getInstance().handleError(error as Error, context);
      return fallbackValue;
    });
  }
};

/**
 * Component error boundary helper
 */
export const errorBoundaryHandler = {
  handleComponentError(error: Error, errorInfo: React.ErrorInfo, componentName: string): AppError {
    if (!error) {
      error = new Error('Unknown component error');
    }
    
    return ErrorHandler.getInstance().handleError(error, {
      component: componentName,
      action: 'render'
    });
  },

  createErrorFallback(componentName: string) {
    return ({ error, resetError }: { error: Error; resetError: () => void }) => (
      <div className="p-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
        <div className="flex items-center space-x-2 mb-4">
          <div className="w-6 h-6 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
            <span className="text-red-600 dark:text-red-400 text-sm">!</span>
          </div>
          <h3 className="text-lg font-medium text-red-800 dark:text-red-200">
            Error in {componentName}
          </h3>
        </div>
        <p className="text-red-700 dark:text-red-300 mb-4">
          {error.message}
        </p>
        <button
          onClick={resetError}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
        >
          Try Again
        </button>
      </div>
    );
  }
};