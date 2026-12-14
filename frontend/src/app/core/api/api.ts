/** Base path of the backend API. Same origin: the dev server proxies it (proxy.conf.json). */
export const API_BASE = '/api/v1';

/** Single-resource response envelope. */
export interface ApiResponse<T> {
  readonly data: T;
}

export const isApiUrl = (url: string): boolean => url.startsWith(`${API_BASE}/`);
