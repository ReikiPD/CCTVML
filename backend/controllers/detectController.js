// ========== MAIN CONTROLLER MODULE ==========
// Controller yang berisi semua business logic untuk operasi deteksi objek, auth, dan management data

// Import axios untuk melakukan HTTP requests ke Python API service
const axios = require("axios");
// Import FormData untuk membuat multipart/form-data saat kirim file ke Python API
const FormData = require("form-data");
// Import fs untuk file system operations (baca/hapus file)
const fs = require("fs");
// Import path untuk manipulasi file paths
const path = require("path");
// Import database connection module untuk query PostgreSQL
const db = require("../db");
// Import bcryptjs untuk hashing dan comparing password user
const bcrypt = require("bcryptjs");
// Import jsonwebtoken untuk membuat dan verifikasi JWT token
const jwt = require("jsonwebtoken");

// ========== OBJECT DETECTION CONTROLLER ==========
// Controller utama untuk menangani deteksi objek dari uploaded image/video
exports.detect = async (req, res) => {
  try {
    // ========== FILE VALIDATION ==========
    // Cek apakah ada file yang diupload melalui multer middleware
    if (!req.file)
      return res.status(400).json({ error: "Tidak ada file yang dikirim" });

    // ========== LOGGING FILE DETAILS ==========
    // Log informasi detail file untuk debugging dan monitoring
    console.log("📤 Mengirim file untuk deteksi:", {
      filename: req.file.originalname, // Nama file asli dari client
      size: req.file.size, // Ukuran file dalam bytes
      mimetype: req.file.mimetype, // MIME type file (image/jpeg, etc)
      model: req.body.model, // Model AI yang digunakan
    });

    // ========== PREPARE FORM DATA FOR PYTHON API ==========
    // Membuat FormData object untuk mengirim file ke Python API
    const form = new FormData();
    // Append file ke form dengan stream reader dari path file yang tersimpan
    form.append(
      "file",
      fs.createReadStream(req.file.path), // Stream file dari disk
      req.file.originalname // Nama file original untuk Python API
    );

    // ========== LOG REQUEST TO PYTHON API ==========
    // Log URL Python API yang akan dituju untuk debugging
    console.log(
      "🔄 Mengirim request ke Python API:",
      process.env.PYTHON_API_URL
    );

    // ========== INITIALIZE DETECTION VARIABLES ==========
    // Variabel untuk menyimpan hasil deteksi dari Python API
    let detections = [];
    // Flag untuk menandakan apakah ada orang terdeteksi (trigger alarm)
    let adaOrang = false;
    // Timestamp dalam seconds untuk disimpan ke database
    const timestamp_sec = Math.floor(Date.now() / 1000);

    try {
      // ========== CALL PYTHON API FOR OBJECT DETECTION ==========
      // Kirim POST request ke Python API dengan file untuk diproses YOLO
      const response = await axios.post(process.env.PYTHON_API_URL, form, {
        headers: form.getHeaders(), // Headers untuk multipart/form-data
        timeout: 30000, // Timeout 30 detik untuk proses deteksi
      });

      // ========== VALIDATE PYTHON API RESPONSE ==========
      // Cek apakah Python API mengembalikan data
      if (!response.data) {
        throw new Error("Tidak ada data yang diterima dari Python API");
      }

      // ========== CLEANUP UPLOADED FILE ==========
      // Hapus file temporary yang telah diproses untuk menghemat disk space
      fs.unlinkSync(req.file.path);

      // ========== VALIDATE RESPONSE STRUCTURE ==========
      // Pastikan response format sesuai yang diharapkan (array detections)
      if (!Array.isArray(response.data?.detections)) {
        throw new Error("Format response tidak valid: detections bukan array");
      }

      // ========== EXTRACT DETECTION RESULTS ==========
      // Ambil array detections dari response Python API
      detections = response.data.detections;
      // Check apakah ada deteksi orang (person class) untuk trigger alarm
      adaOrang = detections.some((det) => det.label === "person");
    } catch (apiError) {
      // ========== HANDLE PYTHON API ERRORS ==========
      // Log error detail dari Python API untuk debugging
      console.error("❌ Python API error:", {
        status: apiError.response?.status, // HTTP status code
        data: apiError.response?.data, // Error response body
        message: apiError.message, // Error message
      });
      // Throw error dengan context yang jelas untuk client
      throw new Error(
        `Gagal memproses gambar di Python API: ${
          apiError.response?.data || apiError.message
        }`
      );
    }

    // ========== SAVE DETECTIONS TO DATABASE ==========
    // Loop setiap detection result dan simpan ke database PostgreSQL
    for (const det of detections) {
      // Insert detection dengan timestamp dan JSON serialized detection data
      await db.query(
        "INSERT INTO detections (timestamp_sec, boxes) VALUES ($1, $2)",
        [timestamp_sec, JSON.stringify(det)] // Simpan detection sebagai JSON
      );
    }

    // ========== LOG SUCCESS ==========
    // Log hasil deteksi untuk monitoring dan debugging
    console.log("✅ Snapshot Deteksi Sukses:", {
      adaOrang, // Boolean: ada orang terdeteksi atau tidak
      jumlahDeteksi: detections.length, // Total jumlah objek yang terdeteksi
    });

    // ========== RETURN SUCCESS RESPONSE ==========
    // Kirim response JSON ke frontend dengan hasil deteksi
    return res.json({
      success: true,
      adaOrang, // Flag untuk trigger alarm di frontend
      detections, // Array detail semua objek yang terdeteksi
      message: adaOrang
        ? "Deteksi orang terdeteksi, alarm menyala!" // Pesan jika ada orang
        : "Tidak ada orang terdeteksi", // Pesan jika tidak ada orang
    });
  } catch (err) {
    // ========== GLOBAL ERROR HANDLING ==========
    // Log error secara detail untuk debugging backend issues
    console.error("❌ Terjadi kesalahan di detectController:", {
      message: err.message, // Error message
      stack: err.stack, // Stack trace untuk debugging
      code: err.code, // Error code jika ada
    });

    // ========== HANDLE SPECIFIC ERROR TYPES ==========
    // Handle connection refused error (Python API tidak running)
    if (err.code === "ECONNREFUSED") {
      return res.status(503).json({
        error:
          "Python API tidak dapat diakses. Pastikan server Python sedang berjalan.",
        detail: err.message,
      });
    }

    // ========== RETURN GENERIC ERROR ==========
    // Return error response untuk semua error lainnya
    return res.status(500).json({
      error: "Terjadi kesalahan saat mendeteksi objek",
      detail: err.message,
    });
  }
};

// ========== STREAM DETECTION CONTROLLER ==========
// Controller untuk menangani deteksi objek dari video stream (RTSP/HTTP stream)
exports.detectStream = async (req, res) => {
  try {
    // ========== EXTRACT STREAM URL FROM QUERY ==========
    // Ambil URL stream dari query parameter request
    const { url } = req.query;
    // Validasi: URL stream wajib ada
    if (!url)
      return res.status(400).json({ error: "Parameter 'url' dibutuhkan" });

    // ========== CONSTRUCT PYTHON STREAM API ENDPOINT ==========
    // Ubah endpoint dari /detect ke /detect_stream untuk stream processing
    const streamEndpoint = process.env.PYTHON_API_URL.replace(
      "/detect", // Replace path deteksi image
      "/detect_stream" // Dengan path deteksi stream
    );

    // ========== CALL PYTHON STREAM API ==========
    // Kirim GET request ke Python API dengan URL stream sebagai parameter
    const response = await axios.get(
      `${streamEndpoint}?url=${encodeURIComponent(url)}` // Encode URL untuk safety
    );

    // ========== PROCESS STREAM DETECTION RESULTS ==========
    // Extract array detections dari response, default empty array jika tidak ada
    const detections = response.data?.detections || [];
    // Check apakah ada person terdeteksi untuk trigger alarm
    const adaOrang = detections.some((det) => det.label === "person");
    // Generate timestamp untuk database record
    const timestamp_sec = Math.floor(Date.now() / 1000);

    // ========== SAVE STREAM DETECTIONS TO DATABASE ==========
    // Loop dan simpan setiap detection result ke database
    for (const det of detections) {
      // Insert detection data sebagai JSON ke PostgreSQL
      await db.query(
        "INSERT INTO detections (timestamp_sec, boxes) VALUES ($1, $2)",
        [timestamp_sec, JSON.stringify(det)]
      );
    }

    // ========== LOG STREAM DETECTION SUCCESS ==========
    // Log hasil deteksi stream untuk monitoring
    console.log("📹 Stream Deteksi Berhasil:", {
      adaOrang, // Boolean: ada orang atau tidak
      jumlahDeteksi: detections.length, // Total objek terdeteksi
    });

    // ========== RETURN STREAM DETECTION RESPONSE ==========
    // Kirim response ke frontend dengan format sama seperti image detection
    return res.json({
      success: true,
      adaOrang, // Flag untuk alarm
      detections, // Array detail deteksi
      message: adaOrang
        ? "Deteksi orang terdeteksi, alarm menyala!"
        : "Tidak ada orang terdeteksi",
    });
  } catch (err) {
    // ========== STREAM DETECTION ERROR HANDLING ==========
    // Log error untuk debugging stream issues
    console.error("❌ detectStream error:", err);
    // Return generic error response
    res.status(500).json({ error: "Gagal mendeteksi dari stream" });
  }
};

// ========== USER REGISTRATION CONTROLLER ==========
// Controller untuk registrasi user baru dengan email/password
exports.register = async (req, res) => {
  // ========== EXTRACT REGISTRATION DATA ==========
  // Ambil data registrasi dari request body
  const { username, email, password } = req.body;
  try {
    // ========== CHECK EMAIL UNIQUENESS ==========
    // Cek apakah email sudah terdaftar di database
    const existing = await db.query("SELECT * FROM users WHERE email = $1", [
      email,
    ]);
    // Jika email sudah ada, tolak registrasi
    if (existing.rows.length > 0) {
      return res.status(400).json({ message: "Email sudah terdaftar" });
    }

    // ========== HASH PASSWORD ==========
    // Hash password dengan bcrypt salt rounds 10 untuk keamanan
    const hashed = await bcrypt.hash(password, 10);

    // ========== INSERT NEW USER ==========
    // Simpan user baru ke database dengan password yang sudah di-hash
    await db.query(
      "INSERT INTO users (username, email, password) VALUES ($1, $2, $3)",
      [username, email, hashed] // Password disimpan dalam bentuk hash, bukan plaintext
    );

    // ========== LOG SUCCESSFUL REGISTRATION ==========
    // Log registrasi sukses untuk monitoring
    console.log("✅ Registrasi berhasil untuk:", email);

    // ========== RETURN SUCCESS RESPONSE ==========
    // Kirim response sukses ke frontend
    res.status(201).json({ message: "Registrasi berhasil" });
  } catch (err) {
    // ========== REGISTRATION ERROR HANDLING ==========
    // Log error dan kirim response error
    console.error("❌ Register error:", err);
    res.status(500).json({ message: "Gagal registrasi" });
  }
};

// ========== USER LOGIN CONTROLLER ==========
// Controller untuk autentikasi user dengan email/password dan generate JWT token
exports.login = async (req, res) => {
  // ========== EXTRACT LOGIN CREDENTIALS ==========
  // Ambil email dan password dari request body
  const { email, password } = req.body;
  try {
    // ========== FIND USER BY EMAIL ==========
    // Cari user berdasarkan email di database
    const result = await db.query("SELECT * FROM users WHERE email = $1", [
      email,
    ]);
    // Jika email tidak ditemukan, tolak login
    if (result.rows.length === 0)
      return res.status(400).json({ message: "Email tidak ditemukan" });

    // ========== VERIFY PASSWORD ==========
    // Ambil data user dari database result
    const user = result.rows[0];
    // Compare password plaintext dengan hash di database menggunakan bcrypt
    const match = await bcrypt.compare(password, user.password);
    // Jika password tidak cocok, tolak login
    if (!match) return res.status(401).json({ message: "Password salah" });

    // ========== GENERATE JWT TOKEN ==========
    // Buat JWT token dengan payload user ID dan email
    const token = jwt.sign(
      { id: user.id, email: user.email }, // Payload: data user yang akan di-encode
      process.env.JWT_SECRET, // Secret key dari environment variable
      {
        expiresIn: "1d", // Token berlaku selama 1 hari
      }
    );

    // ========== LOG SUCCESSFUL LOGIN ==========
    // Log login sukses untuk monitoring
    console.log("🔓 Login sukses:", email);

    // ========== RETURN TOKEN TO FRONTEND ==========
    // Kirim JWT token ke frontend untuk disimpan dan digunakan di subsequent requests
    res.json({ token });
  } catch (err) {
    // ========== LOGIN ERROR HANDLING ==========
    // Log error dan kirim response error
    console.error("❌ Login error:", err);
    res.status(500).json({ message: "Gagal login" });
  }
};

// ========== PUSH NOTIFICATION SUBSCRIPTION CONTROLLER ==========
// Controller untuk menangani subscription browser untuk push notifications
exports.subscribeNotification = async (req, res) => {
  // ========== EXTRACT SUBSCRIPTION DATA ==========
  // Ambil endpoint dan keys dari Web Push API subscription object
  const { endpoint, keys } = req.body;
  // Validasi: endpoint dan keys wajib ada untuk subscription
  if (!endpoint || !keys)
    return res.status(400).json({ message: "Data langganan tidak lengkap" });

  try {
    // ========== SAVE SUBSCRIPTION TO DATABASE ==========
    // Simpan subscription data ke database PostgreSQL
    // ON CONFLICT DO NOTHING: jika endpoint sudah ada, skip insert (prevent duplicate)
    await db.query(
      "INSERT INTO push_subscriptions (endpoint, p256dh, auth) VALUES ($1, $2, $3) ON CONFLICT (endpoint) DO NOTHING",
      [
        endpoint, // URL endpoint unik browser untuk push message
        keys.p256dh, // Public key untuk enkripsi push message
        keys.auth, // Authentication secret untuk verifikasi
      ]
    );

    // ========== LOG SUCCESSFUL SUBSCRIPTION ==========
    // Log subscription berhasil untuk monitoring
    console.log("📬 Subscribe berhasil:", endpoint);

    // ========== RETURN SUCCESS RESPONSE ==========
    // Kirim konfirmasi subscription berhasil ke frontend
    res.json({ message: "Berhasil subscribe push notification" });
  } catch (err) {
    // ========== SUBSCRIPTION ERROR HANDLING ==========
    // Log error dan kirim response error
    console.error("❌ Subscribe error:", err);
    res.status(500).json({ message: "Gagal subscribe push notification" });
  }
};

// ========== PUSH NOTIFICATION UNSUBSCRIPTION CONTROLLER ==========
// Controller untuk menghapus subscription push notification
exports.unsubscribeNotification = async (req, res) => {
  // ========== EXTRACT ENDPOINT ==========
  // Ambil endpoint URL dari request body
  const { endpoint } = req.body;
  // Validasi: endpoint wajib ada untuk unsubscribe
  if (!endpoint)
    return res.status(400).json({ message: "Endpoint tidak valid" });

  try {
    // ========== DELETE SUBSCRIPTION FROM DATABASE ==========
    // Hapus subscription berdasarkan endpoint yang unik
    await db.query("DELETE FROM push_subscriptions WHERE endpoint = $1", [
      endpoint,
    ]);

    // ========== LOG SUCCESSFUL UNSUBSCRIPTION ==========
    // Log unsubscribe berhasil untuk monitoring
    console.log("❌ Unsubscribe berhasil:", endpoint);

    // ========== RETURN SUCCESS RESPONSE ==========
    // Kirim konfirmasi unsubscribe berhasil ke frontend
    res.json({ message: "Berhasil unsubscribe" });
  } catch (err) {
    // ========== UNSUBSCRIPTION ERROR HANDLING ==========
    // Log error dan kirim response error
    console.error("❌ Unsubscribe error:", err);
    res.status(500).json({ message: "Gagal unsubscribe" });
  }
};

// ========== DETECTION LOGS RETRIEVAL CONTROLLER ==========
// Controller untuk mengambil log deteksi dengan informasi tracking dan durasi
exports.getDetectionLogs = async (req, res) => {
  try {
    // ========== QUERY DETECTION LOGS WITH TRACKING INFO ==========
    // Query SQL yang mengambil data deteksi dengan track_id dan duration
    const result = await db.query(`
      SELECT 
        to_char(to_timestamp(timestamp_sec), 'YYYY-MM-DD') AS date,    -- Format tanggal readable
        to_char(to_timestamp(timestamp_sec), 'HH24:MI:SS') AS time,    -- Format waktu readable  
        (boxes->>'track_id')::int AS track_id,                         -- Extract track_id dari JSON
        (boxes->>'duration')::float AS duration_seconds                -- Extract durasi dari JSON
      FROM detections
      WHERE boxes ? 'track_id'                                         -- Filter hanya yang ada track_id
      ORDER BY timestamp_sec DESC                                      -- Urutkan dari yang terbaru
    `);

    // ========== LOG RETRIEVAL SUCCESS ==========
    // Log jumlah entri log yang berhasil diambil
    console.log("📜 Log deteksi diambil:", result.rows.length, "entri");

    // ========== RETURN LOG DATA ==========
    // Kirim array log deteksi ke frontend untuk ditampilkan di tabel
    res.json(result.rows);
  } catch (err) {
    // ========== LOG RETRIEVAL ERROR HANDLING ==========
    // Log error dan kirim response error
    console.error("❌ Log error:", err);
    res.status(500).json({ message: "Gagal mengambil log deteksi" });
  }
};

// ========== DETECTION STATISTICS BY DATE CONTROLLER ==========
// Controller untuk mengambil statistik deteksi berdasarkan tanggal (untuk chart)
exports.statsByDate = async (req, res) => {
  try {
    // ========== QUERY DAILY DETECTION STATISTICS ==========
    // Query SQL untuk menghitung jumlah deteksi person per hari
    const result = await db.query(`
      SELECT 
        to_char(to_timestamp(timestamp_sec), 'YYYY-MM-DD') AS date,    -- Group by tanggal
        COUNT(*) AS count                                              -- Hitung jumlah deteksi per hari
      FROM detections
      WHERE boxes->> 'label' = 'person'                               -- Filter hanya deteksi person
      GROUP BY date ORDER BY date                                     -- Group dan urutkan by tanggal
    `);

    // ========== LOG STATISTICS RETRIEVAL ==========
    // Log jumlah hari yang memiliki data statistik
    console.log(
      "📊 Statistik per tanggal diambil:",
      result.rows.length,
      "hari"
    );

    // ========== RETURN DAILY STATISTICS ==========
    // Kirim data statistik harian ke frontend untuk chart visualization
    res.json(result.rows);
  } catch (err) {
    console.error("❌ Stat date error:", err);
    res.status(500).json({ message: "Gagal ambil statistik" });
  }
};

// ========== Statistik: Per Jam ==========
exports.statsByHour = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT 
        to_char(to_timestamp(timestamp_sec), 'HH24') AS hour,
        COUNT(*) AS count
      FROM detections
      WHERE boxes->> 'label' = 'person'
      GROUP BY hour ORDER BY hour
    `);

    console.log("📈 Statistik per jam diambil:", result.rows.length, "jam");

    res.json(result.rows);
  } catch (err) {
    console.error("❌ Stat hour error:", err);
    res.status(500).json({ message: "Gagal ambil statistik" });
  }
};

// ========== Clear Semua Deteksi (tabel detections) ==========
exports.clearDetections = async (req, res) => {
  try {
    await db.query("DELETE FROM detections");
    console.log("🗑️ Semua data di tabel 'detections' telah dihapus");
    res.json({ message: "Semua data deteksi berhasil dihapus" });
  } catch (err) {
    console.error("❌ Gagal hapus data dari tabel 'detections':", err);
    res.status(500).json({ message: "Gagal menghapus data deteksi" });
  }
};

// ========== Clear Semua Log Deteksi (tabel detection_logs) ==========
exports.clearDetectionLogs = async (req, res) => {
  try {
    await db.query("DELETE FROM detection_logs");
    console.log("🗑️ Semua data di tabel 'detection_logs' telah dihapus");
    res.json({ message: "Semua log deteksi berhasil dihapus" });
  } catch (err) {
    console.error("❌ Gagal hapus data dari tabel 'detection_logs':", err);
    res.status(500).json({ message: "Gagal menghapus log deteksi" });
  }
};

// ========== Ambil Semua Data Users ==========
exports.getAllUsers = async (req, res) => {
  try {
    const result = await db.query(
      "SELECT id, username, email FROM users ORDER BY id"
    );
    console.log("📦 Fetched all users:", result.rows.length);
    res.json({ success: true, users: result.rows });
  } catch (err) {
    console.error("❌ Error getAllUsers:", err);
    res.status(500).json({ message: "Gagal mengambil data user" });
  }
};

// ========== Ambil Semua Data Detections ==========
exports.getAllDetections = async (req, res) => {
  try {
    const result = await db.query(
      "SELECT * FROM detections ORDER BY timestamp_sec DESC"
    );
    console.log("📦 Fetched all detections:", result.rows.length);
    res.json({ success: true, detections: result.rows });
  } catch (err) {
    console.error("❌ Error getAllDetections:", err);
    res.status(500).json({ message: "Gagal mengambil data deteksi" });
  }
};

// ========== Ambil Semua Data Detection Logs ==========
exports.getAllDetectionLogs = async (req, res) => {
  try {
    const result = await db.query(
      "SELECT * FROM detection_logs ORDER BY date DESC, time DESC"
    );
    console.log("📦 Fetched all detection logs:", result.rows.length);
    res.json({ success: true, logs: result.rows });
  } catch (err) {
    console.error("❌ Error getAllDetectionLogs:", err);
    res.status(500).json({ message: "Gagal mengambil data log deteksi" });
  }
};

// ========== Ambil Semua Push Subscriptions (Opsional) ==========
exports.getAllSubscriptions = async (req, res) => {
  try {
    const result = await db.query(
      "SELECT * FROM push_subscriptions ORDER BY id"
    );
    console.log("📦 Fetched all push subscriptions:", result.rows.length);
    res.json({ success: true, subscriptions: result.rows });
  } catch (err) {
    console.error("❌ Error getAllSubscriptions:", err);
    res.status(500).json({ message: "Gagal mengambil data subscription" });
  }
};

// ========== Ringkasan Dashboard ==========
// Menyediakan total pengguna, total deteksi, dan total log
exports.getDashboardSummary = async (req, res) => {
  try {
    const userCountResult = await db.query("SELECT COUNT(*) FROM users");
    const detectionCountResult = await db.query(
      "SELECT COUNT(*) FROM detections"
    );
    const logCountResult = await db.query(
      "SELECT COUNT(*) FROM detection_logs"
    );

    const summary = {
      totalUsers: parseInt(userCountResult.rows[0].count),
      totalDetections: parseInt(detectionCountResult.rows[0].count),
      totalLogs: parseInt(logCountResult.rows[0].count),
    };

    console.log("📊 Ringkasan dashboard dikirim");

    res.json({ success: true, summary });
  } catch (err) {
    console.error("❌ Gagal ambil ringkasan dashboard:", err);
    res.status(500).json({ message: "Gagal mengambil data dashboard" });
  }
};

// ========== User Profile ==========

// GET profile dari JWT
exports.getUserProfile = async (req, res) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader)
      return res.status(401).json({ message: "Token tidak ada" });

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await db.query(
      "SELECT id, username, email FROM users WHERE id = $1",
      [decoded.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User tidak ditemukan" });
    }

    res.json({ success: true, user: result.rows[0] });
  } catch (err) {
    console.error("❌ getUserProfile error:", err);
    res.status(500).json({ message: "Gagal ambil profile" });
  }
};

// UPDATE profile
exports.updateUserProfile = async (req, res) => {
  const { username, email, currentPassword, newPassword } = req.body;

  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader)
      return res.status(401).json({ message: "Token tidak ada" });

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const userResult = await db.query("SELECT * FROM users WHERE id = $1", [
      decoded.id,
    ]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ message: "User tidak ditemukan" });
    }

    const user = userResult.rows[0];

    // kalau ada request ganti password → validasi currentPassword
    if (newPassword) {
      const match = await bcrypt.compare(currentPassword || "", user.password);
      if (!match)
        return res.status(400).json({ message: "Password lama salah" });

      const hashed = await bcrypt.hash(newPassword, 10);
      await db.query(
        "UPDATE users SET username=$1, email=$2, password=$3 WHERE id=$4",
        [username || user.username, email || user.email, hashed, decoded.id]
      );
    } else {
      // update tanpa ganti password
      await db.query("UPDATE users SET username=$1, email=$2 WHERE id=$3", [
        username || user.username,
        email || user.email,
        decoded.id,
      ]);
    }

    console.log("✅ Profile updated:", decoded.id);

    res.json({ success: true, message: "Profile berhasil diupdate" });
  } catch (err) {
    console.error("❌ updateUserProfile error:", err);
    res.status(500).json({ message: "Gagal update profile" });
  }
};

// ========== AI Settings (per user) ==========
exports.getAISettings = async (req, res) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader)
      return res.status(401).json({ message: "Token tidak ada" });

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await db.query(
      "SELECT model, confidence, stream_url FROM ai_settings WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1",
      [decoded.id]
    );

    if (result.rows.length === 0) {
      return res.json({
        success: true,
        settings: {
          model: "yolov8n",
          confidence: 0.5,
          stream_url: "",
        },
      });
    }

    res.json({ success: true, settings: result.rows[0] });
  } catch (err) {
    console.error("❌ getAISettings error:", err);
    res.status(500).json({ message: "Gagal ambil AI settings" });
  }
};

exports.updateAISettings = async (req, res) => {
  const { model, confidence, streamUrl } = req.body;

  if (!model) return res.status(400).json({ message: "Model harus diisi" });

  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader)
      return res.status(401).json({ message: "Token tidak ada" });

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // cek apakah user sudah punya setting
    const existing = await db.query(
      "SELECT id FROM ai_settings WHERE user_id = $1",
      [decoded.id]
    );

    if (existing.rows.length > 0) {
      // update
      await db.query(
        "UPDATE ai_settings SET model=$1, confidence=$2, stream_url=$3, updated_at=NOW() WHERE user_id=$4",
        [model, confidence, streamUrl, decoded.id]
      );
    } else {
      // insert
      await db.query(
        "INSERT INTO ai_settings (user_id, model, confidence, stream_url) VALUES ($1,$2,$3,$4)",
        [decoded.id, model, confidence, streamUrl]
      );
    }

    console.log(`⚙️ AI Settings updated for user ${decoded.id}`);

    res.json({
      success: true,
      message: "AI settings berhasil diperbarui",
      settings: { model, confidence, streamUrl },
    });
  } catch (err) {
    console.error("❌ updateAISettings error:", err);
    res.status(500).json({ message: "Gagal update AI settings" });
  }
};

// ========== MULTI-FEATURE RECOGNITION CONTROLLERS ==========

exports.detectWithRecognition = async (req, res) => {
  try {
    // ========== FILE VALIDATION ==========
    if (!req.file)
      return res.status(400).json({ error: "Tidak ada file yang dikirim" });

    console.log("📤 Mengirim file untuk deteksi dengan recognition:", {
      filename: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
    });

    // ========== PREPARE FORM DATA FOR PYTHON API ==========
    const form = new FormData();
    form.append(
      "file",
      fs.createReadStream(req.file.path),
      req.file.originalname
    );

    // Get confidence from request
    const confidence = parseFloat(req.body.confidence) || 0.5;

    try {
      // ========== SEND REQUEST TO PYTHON RECOGNITION API ==========
      const response = await axios.post(
        `${process.env.PYTHON_API_URL}/detect_with_recognition/`,
        form,
        {
          headers: {
            ...form.getHeaders(),
          },
          params: {
            confidence: confidence,
          },
          timeout: 30000,
        }
      );

      // ========== EXTRACT RECOGNITION RESULTS ==========
      const { detections, recognition_stats, inactive_persons } = response.data;
      const timestamp_sec = Math.floor(Date.now() / 1000);

      // ========== SAVE TO DATABASE WITH RECOGNITION INFO ==========
      for (const det of detections) {
        await db.query(
          "INSERT INTO detections (timestamp_sec, boxes, person_id, is_new_person, similarity_score) VALUES ($1, $2, $3, $4, $5)",
          [
            timestamp_sec,
            JSON.stringify(det),
            det.person_id || null,
            det.is_new_person || false,
            det.similarity_score || 0.0,
          ]
        );
      }

      // ========== LOG RECOGNITION RESULTS ==========
      console.log("✅ Recognition Detection Success:", {
        activePersons: recognition_stats.active_persons,
        totalKnownPersons: recognition_stats.total_known_persons,
        detectionCount: detections.length,
      });

      // ========== RETURN ENHANCED RESPONSE ==========
      return res.json({
        success: true,
        detections,
        recognition_stats,
        inactive_persons,
        message: `Terdeteksi ${detections.length} orang. ${recognition_stats.active_persons} orang aktif.`,
      });
    } catch (apiError) {
      console.error(
        "❌ Python Recognition API Error:",
        apiError.response?.data || apiError.message
      );
      throw new Error(
        `Gagal memproses gambar di Python Recognition API: ${
          apiError.response?.data || apiError.message
        }`
      );
    }
  } catch (err) {
    console.error("❌ Terjadi kesalahan di detectWithRecognition:", err);

    if (err.code === "ECONNREFUSED") {
      return res.status(503).json({
        error:
          "Python Recognition API tidak dapat diakses. Pastikan server Python sedang berjalan.",
        detail: err.message,
      });
    }

    return res.status(500).json({
      error: "Terjadi kesalahan saat memproses deteksi dengan recognition",
      detail: err.message,
    });
  } finally {
    // ========== CLEANUP UPLOADED FILE ==========
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
  }
};

exports.getRecognitionStats = async (req, res) => {
  try {
    // ========== GET RECOGNITION STATS FROM PYTHON API ==========
    const response = await axios.get(
      `${process.env.PYTHON_API_URL}/recognition_stats/`
    );

    res.json({
      success: true,
      data: response.data,
    });
  } catch (err) {
    console.error("❌ getRecognitionStats error:", err);
    res.status(500).json({
      error: "Gagal mendapatkan recognition stats",
      detail: err.message,
    });
  }
};

exports.resetRecognition = async (req, res) => {
  try {
    // ========== RESET RECOGNITION DATA IN PYTHON API ==========
    const response = await axios.post(
      `${process.env.PYTHON_API_URL}/recognition_reset/`
    );

    console.log("🔄 Recognition data reset successfully");

    res.json({
      success: true,
      message: "Recognition data berhasil direset",
    });
  } catch (err) {
    console.error("❌ resetRecognition error:", err);
    res.status(500).json({
      error: "Gagal reset recognition data",
      detail: err.message,
    });
  }
};

exports.updateRecognitionSettings = async (req, res) => {
  try {
    const { similarity_threshold, alarm_enabled } = req.body;

    // ========== UPDATE RECOGNITION SETTINGS IN PYTHON API ==========
    const response = await axios.post(
      `${process.env.PYTHON_API_URL}/recognition_settings/`,
      {
        similarity_threshold: similarity_threshold || 0.7,
        alarm_enabled: alarm_enabled !== undefined ? alarm_enabled : true,
      }
    );

    console.log("⚙️ Recognition settings updated successfully");

    res.json({
      success: true,
      message: "Recognition settings berhasil diperbarui",
      settings: response.data.settings,
    });
  } catch (err) {
    console.error("❌ updateRecognitionSettings error:", err);
    res.status(500).json({
      error: "Gagal update recognition settings",
      detail: err.message,
    });
  }
};
