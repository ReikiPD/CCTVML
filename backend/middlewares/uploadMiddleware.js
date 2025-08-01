// ========== UPLOAD & AUTHENTICATION MIDDLEWARE ==========
// Module yang berisi middleware untuk file upload dan autentikasi JWT

// Import library multer untuk handling multipart/form-data file uploads
const multer = require("multer");
// Import path untuk manipulasi file path
const path = require("path");
// Import JWT untuk verifikasi token autentikasi
const jwt = require("jsonwebtoken");

// ========== MULTER STORAGE CONFIGURATION ==========
// Konfigurasi cara multer menyimpan file yang diupload
const storage = multer.diskStorage({
  // Fungsi untuk menentukan folder tujuan penyimpanan file
  destination: (req, file, cb) => {
    // Simpan semua uploaded file ke folder "uploads/"
    cb(null, "uploads/");
  },
  // Fungsi untuk menentukan nama file yang akan disimpan
  filename: (req, file, cb) => {
    // Generate unique suffix menggunakan timestamp + random number untuk avoid collision
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    // Ekstrak file extension dari original filename
    const ext = path.extname(file.originalname);
    // Format final filename: fieldname-timestamp-random.ext
    // Contoh: file-1642671234567-123456789.jpg
    cb(null, file.fieldname + "-" + uniqueSuffix + ext);
  },
});

// ========== FILE TYPE FILTER ==========
// Fungsi untuk memfilter jenis file yang diizinkan untuk diupload
const fileFilter = (req, file, cb) => {
  // Regex pattern untuk file types yang diizinkan (image dan video)
  const allowedTypes = /jpeg|jpg|png|mp4|avi|mov/;
  // Ekstrak dan lowercase extension dari original filename
  const ext = path.extname(file.originalname).toLowerCase();
  // Cek apakah extension file sesuai dengan pattern yang diizinkan
  if (allowedTypes.test(ext)) {
    // Jika file type valid, lanjutkan upload
    cb(null, true);
  } else {
    // Jika file type tidak valid, tolak upload dengan error message
    cb(new Error("Only image or video files are allowed"), false);
  }
};

// ========== MULTER INSTANCE ==========
// Membuat instance multer dengan konfigurasi storage dan fileFilter
const upload = multer({ storage, fileFilter });

// ========== JWT AUTHENTICATION MIDDLEWARE ==========
// Middleware untuk memverifikasi JWT token pada protected routes
const authenticateToken = (req, res, next) => {
  // Ambil Authorization header dari request
  const authHeader = req.headers.authorization;
  // Cek format header: harus ada dan dimulai dengan "Bearer "
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  // Extract token dari header (remove "Bearer " prefix)
  const token = authHeader.split(" ")[1];
  try {
    // Verifikasi token menggunakan JWT secret dari environment variable
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Simpan decoded user info ke req.user untuk digunakan di controller
    req.user = decoded;
    // Token valid, lanjutkan ke middleware/controller berikutnya
    next();
  } catch (err) {
    // Token tidak valid atau expired
    return res.status(403).json({ message: "Token tidak valid atau expired" });
  }
};

// ========== MODULE EXPORTS ==========
module.exports = {
  // Export multer middleware untuk single file upload dengan field name "file"
  // Digunakan di route POST /api/detect untuk upload gambar/video
  uploadSingle: upload.single("file"),
  // Export JWT authentication middleware untuk protected routes
  // Digunakan di routes yang memerlukan user authentication
  authenticateToken, // optional dipakai sesuai kebutuhan route
};
