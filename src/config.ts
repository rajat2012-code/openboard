// When deploying frontend separately (e.g. Netlify) from backend (e.g. Render),
// set VITE_BACKEND_URL=https://your-render-app.onrender.com in Netlify env vars.
// Leave empty for local dev or single-port Render hosting (uses same origin).
export const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${BACKEND_URL}${cleanPath}`;
}
