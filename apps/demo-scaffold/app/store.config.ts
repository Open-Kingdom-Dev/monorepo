import { createRootStore } from '@open-kingdom/demo-scaffold-frontend-feature-root-store';

// Earlier versions kept the sign-in token here; nothing reads it any more.
function removeLegacyToken() {
  try {
    localStorage.removeItem('token');
  } catch {
    // Storage is blocked, so there is no token either
  }
}

export function createAppStore() {
  removeLegacyToken();
  return createRootStore();
}
