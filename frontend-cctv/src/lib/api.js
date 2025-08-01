// lib/api.js
import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:5000/api", // ganti sesuai backend-mu
});

// Tambah interceptor untuk JWT jika diperlukan
api.interceptors.request.use((config) => {
  const token = typeof window !== "undefined" && localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
