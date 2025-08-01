// ========== FILE ENTRY POINT BACKEND ==========
// File utama yang menjalankan server Express untuk aplikasi CCTV Object Detection

// Import framework Express untuk membuat web server dan REST API
const express = require("express");
// Import middleware CORS untuk mengizinkan request dari domain berbeda (frontend)
const cors = require("cors");
// Import path untuk menangani file path sistem operasi
const path = require("path");
// Load environment variables dari file .env ke process.env
require("dotenv").config();

// Import routes untuk endpoint deteksi objek dan operasi terkait
const detectRoutes = require("./routes/detectRoutes");
// Import dan inisialisasi koneksi database PostgreSQL (akan auto-connect saat di-require)
const db = require("./db"); // inisiasi koneksi DB & log status

// Membuat instance aplikasi Express
const app = express();
// Menentukan port server, ambil dari environment variable atau default 5000
const PORT = process.env.PORT || 5000;

// ========== MIDDLEWARE CONFIGURATION ==========
// Enable CORS untuk semua route agar frontend bisa akses API
app.use(cors());
// Enable parsing JSON request body dengan ukuran default
app.use(express.json());
// Serve static files dari folder uploads agar gambar bisa diakses via URL
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
// Mount semua routes deteksi di prefix /api (contoh: /api/detect, /api/login)
app.use("/api", detectRoutes);

// ========== ROOT ENDPOINT ==========
// Endpoint health check untuk memastikan server berjalan
app.get("/", (req, res) => res.send({ status: "OK", timestamp: Date.now() }));

// ========== START SERVER ==========
// Menjalankan server pada port yang ditentukan
app.listen(PORT, () => {
  console.log(`🚀 Server started on PORT:${PORT}`);
});
