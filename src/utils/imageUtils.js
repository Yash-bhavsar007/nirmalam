/**
 * Resolve image URL to full accessible URL (handling relative uploads, fallback images, data URIs, and full URLs)
 * @param {string} url - Image path or URL
 * @param {string} fallback - Fallback URL if image is missing or invalid
 * @returns {string}
 */
export const getImageUrl = (url, fallback = '') => {
  if (!url || typeof url !== 'string') return fallback;
  let trimmed = url.trim();
  if (!trimmed) return fallback;

  // Base64 or Blob URLs
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // Strip localhost:5000 if it was saved into older records
  if (trimmed.includes('localhost:5000/')) {
    trimmed = trimmed.substring(trimmed.indexOf('localhost:5000/') + 'localhost:5000'.length);
  }

  // Already a full external HTTP/HTTPS URL
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  // Relative upload or static path
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  
  // Resolve host if running with a separate API URL
  const apiBase = import.meta.env.VITE_API_URL || import.meta.env.VITE_BACKEND_URL;
  if (apiBase && typeof apiBase === 'string') {
    const origin = apiBase.replace(/\/api\/?$/, '').replace(/\/$/, '');
    if (origin.startsWith('http://') || origin.startsWith('https://')) {
      if (typeof window !== 'undefined' && window.location.origin !== origin) {
        return `${origin}${cleanPath}`;
      }
    }
  }

  return cleanPath;
};

export default getImageUrl;
