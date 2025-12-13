/**
 * Get the API base URL from environment variable
 */
export const getApiBaseUrl = (): string => {
  return import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
};

/**
 * Normalize an image URL to a full URL
 * Handles both relative paths and absolute URLs
 * @param url - The image URL (can be relative path like /uploads/... or absolute URL)
 * @returns Full URL for the image
 */
export const normalizeImageUrl = (url?: string | null): string | undefined => {
  if (!url) return undefined;
  
  // If it's a data URL (base64), return as-is
  if (url.startsWith('data:')) {
    return url;
  }
  
  // If already a full URL, check if it contains localhost and replace with actual API base URL
  if (url.startsWith('http://') || url.startsWith('https://')) {
    const apiBaseUrl = getApiBaseUrl().replace(/\/+$/, '');
    // Replace localhost URLs with the actual API base URL (handles migration from dev to prod)
    if (url.includes('localhost:3000') || url.includes('127.0.0.1:3000')) {
      // Extract the path from the localhost URL
      const urlObj = new URL(url);
      return `${apiBaseUrl}${urlObj.pathname}${urlObj.search}${urlObj.hash}`;
    }
    // If it's already a full URL with a different domain, return as-is
    return url;
  }
  
  // Otherwise, prepend API base URL
  const baseUrl = getApiBaseUrl().replace(/\/+$/, ''); // Remove trailing slash if present
  const cleaned = url.startsWith('/') ? url : `/${url}`;
  return `${baseUrl}${cleaned}`;
};

