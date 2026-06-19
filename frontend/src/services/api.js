import axios from "axios";

// Detecta si es localhost o la IP de red dinámicamente
const currentHost = window.location.hostname;
const api = axios.create({
  baseURL: `http://${currentHost}:8001`,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("itam_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("itam_token");
      localStorage.removeItem("itam_user");
      window.location.href = "/";
    }
    return Promise.reject(error);
  }
);

export default api;