/**
 * Resolve image URL to full accessible URL (handling relative uploads, fallback images, and full URLs)
 * @param {string} url - Image path or URL
 * @param {string} fallback - Fallback URL if image is missing or invalid
 * @returns {string}
 */
export const getImageUrl = (url, fallback = '') => {
  if (!url || typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  // Base64 or Blob URLs
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // Already a full HTTP/HTTPS URL
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  // Relative upload path from backend
  const backendBase = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  
  return `${backendBase}${cleanPath}`;
};

export default getImageUrl;
