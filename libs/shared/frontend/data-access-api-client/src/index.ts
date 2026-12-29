export * from './lib';
// Ensure endpoints are injected by importing the generated API
import './lib/demo-scaffold-backend/api';
import './lib/api-enhancements';
export { baseApi, ApiKey, apiReducer, apiMiddleware } from './lib/baseApi';
export { setApiBaseUrl, getApiBaseUrl } from './lib/apiConfig';
