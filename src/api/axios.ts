import axios from "axios";

const api = axios.create({
  // Local development: Vite forwards /api to localhost:8080 (see vite.config.ts).
  // Production builds call the hosted backend; VITE_API_URL overrides its address.
  baseURL: import.meta.env.DEV
    ? "/api/v1"
    : import.meta.env.VITE_API_URL || "https://pocket-health-backend.onrender.com/api/v1",

  headers: { "Content-Type": "application/json" },
});

 // Attach JWT token to every request automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("ph_access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally — clear token and redirect to signin
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("ph_access_token");
      localStorage.removeItem("ph_user");
      window.location.href = "/signin";
    }
    return Promise.reject(error);
  }
);

/** WebSocket address on the same backend, e.g. wss://host/api/v1/ws/... */
export const wsUrl = (path: string) =>
  new URL(api.defaults.baseURL!, window.location.origin).href.replace(/^http/, "ws").replace(/\/$/, "") + path;

export default api;
