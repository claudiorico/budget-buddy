import { getIdToken } from '../lib/firebase';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

// Helper to make authenticated API calls
export const apiCall = async (endpoint, options = {}) => {
  const token = await getIdToken();
  
  if (!token) {
    throw new Error('Not authenticated');
  }

  const headers = {
    ...options.headers,
    'Authorization': `Bearer ${token}`,
  };

  // Don't set Content-Type for FormData (file uploads)
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${BACKEND_URL}/api${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    // Token might be expired, try to refresh
    throw new Error('Authentication expired');
  }

  return response;
};

// GET request
export const apiGet = (endpoint) => apiCall(endpoint, { method: 'GET' });

// POST request
export const apiPost = (endpoint, data) => 
  apiCall(endpoint, {
    method: 'POST',
    body: JSON.stringify(data),
  });

// PUT request
export const apiPut = (endpoint, data) =>
  apiCall(endpoint, {
    method: 'PUT',
    body: JSON.stringify(data),
  });

// PATCH request
export const apiPatch = (endpoint, data) =>
  apiCall(endpoint, {
    method: 'PATCH',
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });

// DELETE request
export const apiDelete = (endpoint) =>
  apiCall(endpoint, { method: 'DELETE' });

// File upload
export const apiUpload = (endpoint, file) => {
  const formData = new FormData();
  formData.append('file', file);
  
  return apiCall(endpoint, {
    method: 'POST',
    body: formData,
  });
};
