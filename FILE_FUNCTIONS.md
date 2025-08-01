# 📁 DOKUMENTASI FUNGSI SETIAP FILE

## 🎯 BACKEND FILES

### **📄 ROOT FILES**

#### **`package.json`**

```javascript
// Manifest file untuk Node.js project
{
  "name": "backend",                    // Nama project
  "scripts": {
    "start": "node index.js",           // Production server
    "server": "nodemon index.js"        // Development dengan auto-reload
  },
  "dependencies": {
    "express": "Web server framework",
    "axios": "HTTP client untuk Python API",
    // ... dependencies lainnya
  }
}
```

**Fungsi**: Definisi project, dependencies, dan scripts untuk menjalankan aplikasi

#### **`index.js`** - **ENTRY POINT SERVER**

```javascript
const express = require("express"); // Import web framework
const cors = require("cors"); // Import CORS middleware
const detectRoutes = require("./routes/detectRoutes"); // Import API routes
const db = require("./db"); // Auto-connect ke database

const app = express(); // Create Express app
app.use(cors()); // Enable CORS
app.use(express.json()); // Parse JSON request body
app.use("/uploads", express.static(path.join(__dirname, "uploads"))); // Serve static files
app.use("/api", detectRoutes); // Mount API routes dengan prefix /api

app.listen(PORT, () => {
  // Start server
  console.log(`🚀 Server started on PORT:${PORT}`);
});
```

**Fungsi**: Menginisialisasi dan menjalankan Express server dengan middleware dan routing

#### **`db.js`** - **DATABASE CONNECTION**

```javascript
const { Pool } = require("pg"); // Import PostgreSQL Pool untuk connection pooling

const pool = new Pool({
  // Create connection pool
  host: process.env.PGHOST,
  port: process.env.PGPORT,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
});

pool
  .connect() // Test connection saat startup
  .then((client) => {
    console.log("✅ Koneksi ke PostgreSQL berhasil.");
    client.release(); // Release connection back to pool
  })
  .catch((err) => {
    console.error("❌ Gagal koneksi ke PostgreSQL:", err.message);
    process.exit(1); // Exit aplikasi jika DB connection gagal
  });

module.exports = {
  query: (text, params) => pool.query(text, params), // Export query method
};
```

**Fungsi**: Mengelola koneksi database PostgreSQL dengan connection pooling dan error handling

---

### **🛣️ ROUTES FILES**

#### **`routes/detectRoutes.js`** - **API ENDPOINT DEFINITIONS**

```javascript
const express = require("express");
const router = express.Router();
const {
  uploadSingle,
  authenticateToken,
} = require("../middlewares/uploadMiddleware.js");
const detectController = require("../controllers/detectController.js");

// ========== PUBLIC ROUTES ==========
router.post("/register", detectController.register); // User registration
router.post("/login", detectController.login); // User authentication

// ========== DETECTION ROUTES ==========
router.post("/detect", uploadSingle, detectController.detect); // Image detection dengan file upload
router.get("/detect-stream", authenticateToken, detectController.detectStream); // Stream detection

// ========== PROTECTED ROUTES ==========
router.get("/logs", authenticateToken, detectController.getDetectionLogs); // Detection logs
router.get("/stats/by-date", authenticateToken, detectController.statsByDate); // Statistics
router.delete(
  "/clear/detections",
  authenticateToken,
  detectController.clearDetections
); // Admin

module.exports = router;
```

**Fungsi**: Mendefinisikan semua endpoint API dengan middleware yang sesuai (auth, upload, dll)

---

### **🎮 CONTROLLERS FILES**

#### **`controllers/detectController.js`** - **BUSINESS LOGIC CORE**

##### **🔍 Object Detection Function**

```javascript
exports.detect = async (req, res) => {
  try {
    // ========== FILE VALIDATION ==========
    if (!req.file)
      return res.status(400).json({ error: "Tidak ada file yang dikirim" });

    // ========== PREPARE FORM DATA ==========
    const form = new FormData();
    form.append(
      "file",
      fs.createReadStream(req.file.path),
      req.file.originalname
    );

    // ========== CALL PYTHON API ==========
    const response = await axios.post(process.env.PYTHON_API_URL, form, {
      headers: form.getHeaders(),
      timeout: 30000,
    });

    // ========== PROCESS RESULTS ==========
    const detections = response.data.detections;
    const adaOrang = detections.some((det) => det.label === "person");

    // ========== SAVE TO DATABASE ==========
    for (const det of detections) {
      await db.query(
        "INSERT INTO detections (timestamp_sec, boxes) VALUES ($1, $2)",
        [timestamp_sec, JSON.stringify(det)]
      );
    }

    // ========== RETURN RESPONSE ==========
    return res.json({ success: true, adaOrang, detections });
  } catch (err) {
    // Error handling
  }
};
```

**Fungsi**: Menerima file upload → kirim ke Python API → simpan hasil ke database → return ke frontend

##### **📹 Stream Detection Function**

```javascript
exports.detectStream = async (req, res) => {
  const { url } = req.query; // Extract stream URL dari query parameter

  const streamEndpoint = process.env.PYTHON_API_URL.replace(
    "/detect",
    "/detect_stream"
  );
  const response = await axios.get(
    `${streamEndpoint}?url=${encodeURIComponent(url)}`
  );

  const detections = response.data?.detections || [];
  const adaOrang = detections.some((det) => det.label === "person");

  // Save to database dan return results
};
```

**Fungsi**: Proxy request ke Python API untuk stream detection, save results ke database

##### **🔐 Authentication Functions**

```javascript
exports.register = async (req, res) => {
  const { username, email, password } = req.body;

  // Check email uniqueness
  const existing = await db.query("SELECT * FROM users WHERE email = $1", [
    email,
  ]);
  if (existing.rows.length > 0)
    return res.status(400).json({ message: "Email sudah terdaftar" });

  // Hash password
  const hashed = await bcrypt.hash(password, 10);

  // Save to database
  await db.query(
    "INSERT INTO users (username, email, password) VALUES ($1, $2, $3)",
    [username, email, hashed]
  );
};

exports.login = async (req, res) => {
  const { email, password } = req.body;

  // Find user
  const result = await db.query("SELECT * FROM users WHERE email = $1", [
    email,
  ]);
  const user = result.rows[0];

  // Verify password
  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(401).json({ message: "Password salah" });

  // Generate JWT token
  const token = jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_SECRET,
    {
      expiresIn: "1d",
    }
  );

  res.json({ token });
};
```

**Fungsi**: Handle user registration dengan password hashing dan login dengan JWT token generation

##### **📊 Statistics Functions**

```javascript
exports.statsByDate = async (req, res) => {
  const result = await db.query(`
    SELECT 
      to_char(to_timestamp(timestamp_sec), 'YYYY-MM-DD') AS date,
      COUNT(*) AS count
    FROM detections
    WHERE boxes->> 'label' = 'person'
    GROUP BY date ORDER BY date
  `);

  res.json(result.rows);
};
```

**Fungsi**: Query database untuk statistik detection berdasarkan tanggal, untuk chart visualization

---

### **🛡️ MIDDLEWARES FILES**

#### **`middlewares/uploadMiddleware.js`** - **FILE UPLOAD & AUTH**

```javascript
const multer = require("multer");
const jwt = require("jsonwebtoken");

// ========== MULTER CONFIGURATION ==========
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/"); // Simpan ke folder uploads/
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + "-" + uniqueSuffix + ext); // Generate unique filename
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|mp4|avi|mov/;
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedTypes.test(ext)) {
    cb(null, true); // Accept file
  } else {
    cb(new Error("Only image or video files are allowed"), false); // Reject file
  }
};

const upload = multer({ storage, fileFilter });

// ========== JWT AUTHENTICATION ==========
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // Attach user info ke request
    next(); // Continue ke next middleware/controller
  } catch (err) {
    return res.status(403).json({ message: "Token tidak valid atau expired" });
  }
};

module.exports = {
  uploadSingle: upload.single("file"), // Middleware untuk single file upload
  authenticateToken, // Middleware untuk JWT verification
};
```

**Fungsi**: Konfigurasi multer untuk file upload dan JWT middleware untuk authentication

---

## 🐍 PYTHON SERVICE FILES

### **`python-service/recog.py`** - **YOLO DETECTION CORE**

```python
import cv2
from ultralytics import YOLO
from pathlib import Path

class ObjectDetector:
    def __init__(self):
        self.models = {}                    # Cache untuk loaded models
        self.available_models = ['yolov8n', 'yolov8s', 'yolov8x']
        self.current_model = 'yolov8n'     # Default model
        self.load_model(self.current_model)

    def load_model(self, model_name: str):
        """Load YOLO model file ke memory dengan caching"""
        if model_name not in self.models:
            model_path = Path(__file__).parent / f"{model_name}.pt"
            if model_path.exists():
                self.models[model_name] = YOLO(str(model_path))  # Load YOLO model
            else:
                raise FileNotFoundError(f"Model file {model_name}.pt not found")

        self.current_model = model_name
        return self.models[model_name]

    def detect_from_image(self, image_path: str, confidence: float = 0.5):
        """Run YOLO detection pada image file"""
        model = self.models[self.current_model]
        results = model(image_path, conf=confidence)    # Run YOLO inference
        detections = []

        for r in results:
            for box in r.boxes:
                xyxy = box.xyxy[0].tolist()             # Bounding box coordinates
                conf = float(box.conf[0])               # Confidence score
                cls = int(box.cls[0])                   # Class index
                label = model.names[cls]                # Class name

                if conf >= confidence:
                    detections.append({
                        "label": label,
                        "confidence": round(conf, 2),
                        "box": [round(xyxy[0], 2), round(xyxy[1], 2),
                               round(xyxy[2], 2), round(xyxy[3], 2)]
                    })

        return detections

    def detect_from_image_array(self, frame, confidence: float = 0.5, classes=None):
        """Run YOLO detection pada frame array (untuk video stream)"""
        model = self.models[self.current_model]

        if isinstance(classes, str):
            classes = [classes]                         # Convert string ke list

        results = model(frame, conf=confidence)         # Run inference pada frame
        detections = []

        for r in results:
            for box in r.boxes:
                xyxy = box.xyxy[0].tolist()
                conf = float(box.conf[0])
                cls = int(box.cls[0])
                label = model.names[cls]

                # Filter berdasarkan confidence dan class
                if conf >= confidence and (not classes or label in classes):
                    detections.append({
                        "label": label,
                        "confidence": round(conf, 2),
                        "box": [round(xyxy[0], 2), round(xyxy[1], 2),
                               round(xyxy[2], 2), round(xyxy[3], 2)]
                    })

        return detections

# Global detector instance
detector = ObjectDetector()
```

**Fungsi**: Core YOLO detection class dengan model management, image/video processing, dan result formatting

### **`python-service/recog_api.py`** - **FASTAPI WEB SERVER**

```python
from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import cv2
from recog import detector

app = FastAPI(title="YOLO Detection API", version="1.0")

# ========== CORS MIDDLEWARE ==========
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

@app.post("/detect/")
async def detect_image(file: UploadFile = File(...), confidence: float = Query(0.5, ge=0.0, le=1.0)):
    """Endpoint untuk image detection"""
    # Save uploaded file ke temporary directory
    tmp_dir = Path(tempfile.mkdtemp())
    tmp_path = tmp_dir / file.filename

    try:
        with tmp_path.open("wb") as f:
            shutil.copyfileobj(file.file, f)        # Save uploaded file

        # Run YOLO detection
        detections = detector.detect_from_image(str(tmp_path), confidence)
        return JSONResponse(content={"detections": detections})
    finally:
        # Cleanup temporary files
        tmp_path.unlink(missing_ok=True)
        tmp_dir.rmdir()

@app.get("/detect_stream/")
async def detect_stream(url: str = Query(...), confidence: float = Query(0.5),
                       alert_threshold: int = Query(1), camera_id: str = Query(None)):
    """Endpoint untuk video stream detection"""
    # Open video stream
    cap = cv2.VideoCapture(url)
    if not cap.isOpened():
        raise HTTPException(status_code=400, detail="Could not open stream")

    # Read frame
    ret, frame = cap.read()
    if not ret:
        raise HTTPException(status_code=400, detail="Could not read frame")

    # Run detection dengan filter person class only
    detections = detector.detect_from_image_array(frame, confidence, classes=["person"])
    person_count = len(detections)

    # Return results
    return {"detections": detections, "person_count": person_count}
```

**Fungsi**: FastAPI web server untuk expose YOLO detection sebagai REST API endpoints

---

## ⚛️ FRONTEND FILES

### **`frontend-cctv/package.json`**

```json
{
  "name": "frontend-cctv",
  "scripts": {
    "dev": "next dev --turbopack", // Development server dengan Turbopack
    "build": "next build", // Build untuk production
    "start": "next start", // Production server
    "lint": "next lint" // Code quality check
  },
  "dependencies": {
    "next": "15.4.4", // React framework
    "react": "19.1.0", // UI library
    "axios": "^1.11.0", // HTTP client
    "js-cookie": "^3.0.5", // Cookie management
    "react-toastify": "^11.0.5", // Notifications
    "recharts": "^3.1.0" // Data visualization
  }
}
```

### **`src/app/layout.tsx`** - **ROOT LAYOUT**

```tsx
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// Font configuration
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// SEO metadata
export const metadata: Metadata = {
  title: "CCTV Object Detection",
  description: "AI-powered CCTV monitoring system",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children} {/* All pages will render here */}
      </body>
    </html>
  );
}
```

**Fungsi**: Root layout yang wrap semua pages dengan global fonts, metadata, dan HTML structure

### **`src/app/page.tsx`** - **LANDING PAGE**

```tsx
import Image from "next/image";

export default function Home() {
  return (
    <div className="min-h-screen p-8">
      <main className="flex flex-col gap-8 items-center">
        <Image
          src="/next.svg"
          alt="Next.js logo"
          width={180}
          height={38}
          priority
        />

        {/* Navigation links to different features */}
        <div className="flex gap-4">
          <a href="/login" className="btn-primary">
            Login
          </a>
          <a href="/register" className="btn-secondary">
            Register
          </a>
          <a href="/dashboard" className="btn-primary">
            Dashboard
          </a>
        </div>
      </main>
    </div>
  );
}
```

**Fungsi**: Landing page dengan navigation ke berbagai fitur aplikasi

---

## 📊 FILE RELATIONSHIP DIAGRAM

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (Next.js)                       │
├─────────────────┬─────────────────┬─────────────────────────────┤
│ layout.tsx      │ page.tsx        │ login/page.tsx              │
│ (Root Layout)   │ (Landing)       │ (Authentication)            │
├─────────────────┼─────────────────┼─────────────────────────────┤
│ dashboard/      │ detection/      │ realtime/page.tsx           │
│ page.tsx        │ page.tsx        │ (Live Stream)               │
│ (Statistics)    │ (Upload)        │                             │
└─────────────────┴─────────────────┴─────────────────────────────┘
                            │
                    ┌───────▼───────┐
                    │   HTTP/API    │
                    │   (axios)     │
                    └───────┬───────┘
                            │
┌─────────────────────────────────────────────────────────────────┐
│                       BACKEND (Node.js)                         │
├─────────────────┬─────────────────┬─────────────────────────────┤
│ index.js        │ db.js           │ detectRoutes.js             │
│ (Entry Point)   │ (Database)      │ (API Routes)                │
├─────────────────┼─────────────────┼─────────────────────────────┤
│ detectController.js              │ uploadMiddleware.js          │
│ (Business Logic)                 │ (File Upload + Auth)         │
└─────────────────┬─────────────────┴─────────────────────────────┘
                  │
          ┌───────▼───────┐
          │   HTTP/API    │
          │   (axios)     │
          └───────┬───────┘
                  │
┌─────────────────────────────────────────────────────────────────┐
│                   PYTHON SERVICE (FastAPI)                      │
├─────────────────┬─────────────────┬─────────────────────────────┤
│ recog_api.py    │ recog.py        │ alert_service.py            │
│ (Web Server)    │ (YOLO Core)     │ (Notifications)             │
├─────────────────┼─────────────────┼─────────────────────────────┤
│ recording_service.py             │ *.pt (YOLO Models)           │
│ (Video Recording)                │ (AI Model Files)             │
└─────────────────┴─────────────────┴─────────────────────────────┘
```

Setiap file memiliki tanggung jawab spesifik dan saling berkorelasi untuk membentuk sistem CCTV Object Detection yang lengkap.
