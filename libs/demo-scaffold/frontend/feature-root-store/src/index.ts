import { configureStore } from '@reduxjs/toolkit';
import {
  LoggerKey,
  createConsoleLoggerMiddleware,
  createHttpLoggerMiddleware,
  loggerReducer,
  addLog,
} from '@open-kingdom/shared-frontend-data-access-logger';
import {
  NotificationKey,
  notificationReducer,
  showErrorNotification,
} from '@open-kingdom/shared-frontend-data-access-notifications';
import {
  ApiKey,
  apiReducer,
  apiMiddleware,
} from '@open-kingdom/shared-frontend-data-access-api-client';
import { createReduxRTKErrorMiddleware } from '@open-kingdom/shared-frontend-feature-error-autologger';
import {
  CatFactsApiKey,
  catFactsApiReducer,
  catFactsApiMiddleware,
} from '@open-kingdom/shared-frontend-data-access-external-api';

export const createRootStore = () => {
  const rtkErrorMiddleware = createReduxRTKErrorMiddleware({
    logAction: addLog,
    notifyAction: showErrorNotification,
    shouldHandle: (action: unknown) => {
      // Do not notify or log condition errors (aborted queries/mutations)
      const act = action as {
        meta?: { condition?: boolean; arg?: { endpointName?: string } };
        error?: { name?: string };
        payload?: { status?: unknown };
      };
      if (
        act?.meta?.condition === true ||
        act?.error?.name === 'ConditionError'
      ) {
        return false;
      }
      // A 401 from /auth/me is how the app learns it is signed out, not an error
      if (
        act?.meta?.arg?.endpointName === 'authControllerGetMe' &&
        act?.payload?.status === 401
      ) {
        return false;
      }
      return true;
    },
  });

  return configureStore({
    reducer: {
      [LoggerKey]: loggerReducer,
      [NotificationKey]: notificationReducer,
      [ApiKey]: apiReducer,
      [CatFactsApiKey]: catFactsApiReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: {
          ignoredActions: ['persist/PERSIST'],
        },
      })
        .prepend(createConsoleLoggerMiddleware())
        .prepend(createHttpLoggerMiddleware())
        .concat(apiMiddleware)
        .concat(catFactsApiMiddleware)
        .concat(rtkErrorMiddleware),
  });
};
