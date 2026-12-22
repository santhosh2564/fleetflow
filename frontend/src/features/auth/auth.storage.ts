const ACCESS_TOKEN_STORAGE_KEY = 'fleetflow.auth.accessToken';

/**
 * Tab-scoped Bearer token persistence using sessionStorage.
 * Note: sessionStorage reduces persistence compared to localStorage, but remains
 * readable by JavaScript if an XSS vulnerability exists. Never store passwords or
 * treat client-side values as authoritative authorization data.
 */
export function getStoredAccessToken(): string | null {
  try {
    const token = globalThis.sessionStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
    return token && token.trim().length > 0 ? token : null;
  } catch {
    return null;
  }
}

export function setStoredAccessToken(token: string): void {
  try {
    globalThis.sessionStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota/privacy-mode errors; caller still holds auth state in memory.
  }
}

export function clearStoredAccessToken(): void {
  try {
    globalThis.sessionStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access errors during logout cleanup.
  }
}
