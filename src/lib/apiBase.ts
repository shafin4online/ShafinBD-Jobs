/**
 * Configurable API Base URL Helper
 *
 * - On Vercel (https://www.jobs.shafinbd.com) with a self-hosted PostgreSQL backend
 *   behind Cloudflare Tunnel, set `VITE_API_BASE_URL=https://api.jobs.shafinbd.com`.
 * - In local full-stack dev (`npm run dev`), leave it empty to use same-origin `/api/...`.
 */
export const API_BASE_URL: string = String(
  (import.meta as any).env?.VITE_API_BASE_URL || ''
).replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${cleanPath}`;
}
