import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:5000/api',
  headers: { Accept: 'application/json' },
});

// Axios sets the request Content-Type when a call sends a JSON body.
export default api;
