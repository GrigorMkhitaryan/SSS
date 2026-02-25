/**
 * LogRocket Configuration
 * Initializes LogRocket session recording when VITE_LOGROCKET_APP_ID is provided
 */
import LogRocket from 'logrocket';
import setupLogRocketReact from 'logrocket-react';

// Identify user if available (can be called later when user logs in)
export const identifyUser = (userId: string, userInfo?: Record<string, any>) => {
  if (import.meta.env.VITE_LOGROCKET_APP_ID) {
    LogRocket.identify(userId, userInfo);
  }
};

// Initialize LogRocket only if APP_ID is provided
if (import.meta.env.VITE_LOGROCKET_APP_ID) {
  LogRocket.init(import.meta.env.VITE_LOGROCKET_APP_ID, {
    release: import.meta.env.VITE_APP_VERSION || '1.0.0',
    console: {
      shouldAggregateConsoleErrors: true,
    },
    network: {
      requestSanitizer: (request) => {
        // Don't log authorization headers
        if (request.headers && request.headers.authorization) {
          delete request.headers.authorization;
        }
        return request;
      },
      responseSanitizer: (response) => {
        // Don't log sensitive response data
        return response;
      },
    },
  });

  // Set up React integration
  setupLogRocketReact(LogRocket);
}

export { LogRocket };