// ========== DATABASE CONNECTION MODULE ==========
// Module untuk mengelola koneksi PostgreSQL menggunakan connection pooling

// Import Pool class dari library pg untuk membuat connection pool ke PostgreSQL
const { Pool } = require("pg");
// Load environment variables untuk konfigurasi database
require("dotenv").config();

// ========== CONNECTION POOL SETUP ==========
// Membuat connection pool untuk efficient database connections management
// Pool akan maintain multiple connections dan reuse existing connections
const pool = new Pool({
  // Host database PostgreSQL (biasanya localhost atau IP server database)
  host: process.env.PGHOST,
  // Port database PostgreSQL (default 5432)
  port: process.env.PGPORT,
  // Username untuk autentikasi database
  user: process.env.PGUSER,
  // Password untuk autentikasi database
  password: process.env.PGPASSWORD,
  // Nama database yang akan digunakan
  database: process.env.PGDATABASE,
});

// ========== CONNECTION TEST ==========
// Melakukan test koneksi saat aplikasi startup untuk memastikan database tersedia
pool
  .connect()
  .then((client) => {
    // Jika koneksi berhasil, tampilkan pesan sukses dan release client kembali ke pool
    console.log("✅ Koneksi ke PostgreSQL berhasil.");
    client.release(); // Penting: release client kembali ke pool setelah digunakan
  })
  .catch((err) => {
    // Jika koneksi gagal, tampilkan error dan terminate aplikasi
    console.error("❌ Gagal koneksi ke PostgreSQL:", err.message);
    process.exit(1); // keluar jika gagal koneksi - aplikasi tidak bisa jalan tanpa DB
  });

// ========== MODULE EXPORTS ==========
// Export object dengan method query untuk digunakan di controller dan routes
module.exports = {
  // Method query yang akan digunakan di seluruh aplikasi untuk execute SQL
  // Menerima parameter: text (SQL query string) dan params (array parameter untuk prepared statement)
  // Mengembalikan Promise yang resolve ke result set atau reject ke error
  query: (text, params) => pool.query(text, params),
};
