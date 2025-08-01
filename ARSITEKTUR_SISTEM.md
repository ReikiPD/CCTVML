# 📋 DOKUMENTASI ARSITEKTUR SISTEM CCTV OBJECT DETECTION

## 🏗️ OVERVIEW ARSITEKTUR

Sistem CCTV Object Detection ini menggunakan arsitektur **3-tier** dengan komponen terpisah:

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   FRONTEND      │────│    BACKEND      │────│  PYTHON SERVICE │
│   (Next.js)     │    │   (Node.js)     │    │    (FastAPI)    │
│                 │    │                 │    │                 │
│ - React UI      │    │ - REST API      │    │ - YOLO Models   │
│ - User Auth     │    │ - JWT Auth      │    │ - Detection AI  │
│ - File Upload   │    │ - File Upload   │    │ - Stream Process│
│ - Charts/Stats  │    │ - Database      │    │ - Alert System │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │                       │                       │
    ┌─────────┐              ┌─────────┐              ┌─────────┐
    │ Browser │              │PostgreSQL│              │ YOLO    │
    │ Storage │              │Database │              │ Models  │
    └─────────┘              └─────────┘              └─────────┘
```

---

## 📁 STRUKTUR DIREKTORI & FUNGSI

### **BACKEND** (`/backend/`)

#### 📄 **File Konfigurasi**

- **`package.json`** → Dependency management dan scripts
- **`index.js`** → **ENTRY POINT** server Express
- **`db.js`** → Koneksi database PostgreSQL dengan connection pooling

#### 🛣️ **Routes** (`/routes/`)

- **`detectRoutes.js`** → Definisi semua endpoint API
  - `/api/detect` → Upload image untuk deteksi
  - `/api/detect-stream` → Deteksi dari video stream
  - `/api/login` → Autentikasi user
  - `/api/register` → Registrasi user baru
  - `/api/logs` → Ambil log deteksi
  - `/api/stats/*` → Statistik untuk charts

#### 🎮 **Controllers** (`/controllers/`)

- **`detectController.js`** → **BUSINESS LOGIC UTAMA**
  - `detect()` → Proses upload file → Python API → save DB
  - `detectStream()` → Proses video stream detection
  - `register()` → Hash password → save user ke DB
  - `login()` → Verify password → generate JWT token
  - `getDetectionLogs()` → Query detection logs dari DB
  - `statsByDate()` → Query statistics untuk charts

#### 🛡️ **Middlewares** (`/middlewares/`)

- **`uploadMiddleware.js`** → Multer config untuk file upload + JWT auth

#### 🐍 **Python Service** (`/python-service/`)

- **`recog_api.py`** → **FastAPI server** untuk YOLO detection
- **`recog.py`** → **Core YOLO class** dengan multiple models
- **`alert_service.py`** → Push notification system
- **`recording_service.py`** → Video recording automation

---

### **FRONTEND** (`/frontend-cctv/`)

#### ⚙️ **Konfigurasi**

- **`package.json`** → Next.js dependencies dan scripts
- **`next.config.ts`** → Next.js configuration
- **`tailwind.config.js`** → TailwindCSS styling

#### 🖼️ **UI Components** (`/src/app/`)

- **`layout.tsx`** → **Root layout** dengan global fonts
- **`page.tsx`** → Landing page / dashboard
- **`login/page.tsx`** → User authentication form
- **`dashboard/page.tsx`** → Main dashboard dengan stats
- **`detection/page.tsx`** → Upload & detection interface
- **`realtime/page.tsx`** → Live stream monitoring
- **`logs/page.tsx`** → Detection logs table
- **`settings/page.tsx`** → AI model configuration

---

## 🔄 FLOW DATA & KORELASI SISTEM

### **1. User Authentication Flow**

```
Frontend ──POST /api/login──▶ Backend ──bcrypt.compare()──▶ JWT Token ──▶ Frontend Storage
   │                           │
   │◀────── JWT Token ──────────┘
   │
   └──── Store in Cookie/localStorage ────▶ Subsequent API calls
```

### **2. Object Detection Flow**

```
Frontend Upload ──POST /api/detect──▶ Backend ──FormData──▶ Python API ──YOLO──▶ Results
    │                                    │                      │
    │◀─── Detection Results ─────────────┘                      │
    │                                    │                      │
    └── Display UI ◀─── JSON Response ───┴── Save to Database ──┘
```

### **3. Real-time Stream Flow**

```
Frontend ──GET /api/detect-stream?url=──▶ Backend ──HTTP──▶ Python API
   │                                         │                  │
   │                                         │             ┌─────▼─────┐
   │                                         │             │ OpenCV    │
   │                                         │             │ Read Frame│
   │                                         │             │ YOLO Det. │
   │                                         │             └─────┬─────┘
   │                                         │                   │
   │◀─── Real-time Results ─────────────────┴◀── JSON Results ──┘
```

### **4. Database Correlation**

```
PostgreSQL Tables:
├── users (id, username, email, password_hash)
├── detections (id, timestamp_sec, boxes_json)
├── detection_logs (id, date, time, track_id, duration)
├── push_subscriptions (id, endpoint, p256dh, auth)
└── ai_settings (id, user_id, model, confidence, stream_url)
```

---

## 🧩 KORELASI ANTAR KOMPONEN

### **Frontend ↔ Backend**

- **Authentication**: JWT token untuk semua protected routes
- **File Upload**: FormData dengan multer middleware
- **Real-time Data**: Polling atau WebSocket untuk live updates
- **CORS**: Backend allow origin frontend untuk cross-domain requests

### **Backend ↔ Python Service**

- **HTTP Communication**: Axios client dari Node.js ke FastAPI
- **File Transfer**: FormData untuk image/video files
- **Model Management**: AI settings sync antara Node.js dan Python
- **Error Handling**: Timeout dan retry logic untuk Python API calls

### **Python Service ↔ AI Models**

- **YOLO Integration**: Ultralytics YOLO dengan multiple model support
- **Model Caching**: Load model sekali, reuse untuk performance
- **Stream Processing**: OpenCV untuk real-time video processing
- **Detection Output**: Structured JSON dengan bounding boxes

---

## 🔧 DEPENDENCY CORRELATION

### **Backend Dependencies**

```javascript
{
  "express": "Web server framework",
  "axios": "HTTP client untuk Python API",
  "multer": "File upload middleware",
  "jsonwebtoken": "JWT authentication",
  "bcryptjs": "Password hashing",
  "pg": "PostgreSQL database client",
  "cors": "Cross-origin resource sharing",
  "dotenv": "Environment variables"
}
```

### **Frontend Dependencies**

```javascript
{
  "next": "React framework dengan SSR",
  "react": "UI component library",
  "axios": "HTTP client untuk backend API",
  "js-cookie": "JWT token management",
  "react-toastify": "User notifications",
  "recharts": "Data visualization charts",
  "tailwindcss": "Utility-first CSS framework"
}
```

### **Python Dependencies**

```python
{
  "fastapi": "Modern web framework for APIs",
  "ultralytics": "YOLO model implementation",
  "opencv-python": "Computer vision library",
  "pydantic": "Data validation and serialization",
  "uvicorn": "ASGI server for FastAPI"
}
```

---

## 🌐 API ENDPOINTS CORRELATION

### **Public Endpoints**

- `POST /api/register` → User registration
- `POST /api/login` → User authentication
- `POST /api/detect` → Object detection (with file upload)

### **Protected Endpoints** (Require JWT)

- `GET /api/detect-stream` → Video stream detection
- `GET /api/logs` → Detection history logs
- `GET /api/stats/by-date` → Detection statistics
- `DELETE /api/clear/detections` → Clear detection data
- `GET /api/dashboard/summary` → Dashboard overview

### **Python API Endpoints**

- `POST /detect/` → Process uploaded images
- `GET /detect_stream/` → Process video streams
- `POST /detect_video/` → Process video files
- `POST /settings/ai` → Update AI model settings

---

## 🔐 SECURITY IMPLEMENTATION

### **Authentication & Authorization**

1. **Password Security**: bcrypt hashing dengan salt rounds 10
2. **JWT Token**: Signed dengan secret key, expire 1 day
3. **Route Protection**: Middleware authentication untuk protected routes
4. **CORS Policy**: Configured untuk allow specific frontend origin

### **File Upload Security**

1. **File Type Filter**: Hanya allow image/video formats
2. **File Size Limits**: Multer configuration dengan size limits
3. **Temporary Storage**: Auto-cleanup uploaded files after processing
4. **Path Traversal Protection**: Safe file naming dengan timestamp

---

## 📊 DATA FLOW CORRELATION

### **Detection Data Pipeline**

```
User Upload ──▶ Multer ──▶ Temporary File ──▶ Python API ──▶ YOLO Processing
     │                                                            │
     │                                                            ▼
     │                                                      JSON Results
     │                                                            │
     │◀─── UI Update ◀─── API Response ◀─── Database Save ◀──────┘
```

### **Statistics Generation**

```
Detection Records ──▶ PostgreSQL Queries ──▶ Aggregated Data ──▶ Charts
      │                       │                      │              │
      │                   GROUP BY                JSON Array    Recharts
      │                   date/hour               Frontend       Library
      │                                                           │
      └── Raw Detection Data ──────────────────────────────────▶ UI
```

---

## 🚀 DEPLOYMENT CORRELATION

### **Development Environment**

```bash
# Backend
cd backend && npm run server     # Nodemon auto-reload
cd python-service && uvicorn recog_api:app --reload

# Frontend
cd frontend-cctv && npm run dev  # Next.js development server
```

### **Production Environment**

```bash
# Backend
cd backend && npm start          # Node.js production
cd python-service && uvicorn recog_api:app --host 0.0.0.0

# Frontend
cd frontend-cctv && npm run build && npm start  # Next.js production
```

---

## 📈 MONITORING & LOGGING

### **Backend Logging**

- Console logs dengan emoji indicators (✅ ❌ 📤 🔄)
- Error tracking dengan stack traces
- Database operation logging
- API call monitoring

### **Python Service Logging**

- FastAPI automatic request logging
- YOLO model performance metrics
- Stream connection status
- Detection confidence tracking

### **Frontend Monitoring**

- React error boundaries
- API call status tracking
- User interaction analytics
- Performance monitoring

---

## 🔧 CONFIGURATION CORRELATION

### **Environment Variables**

```bash
# Backend (.env)
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGPASSWORD=password
PGDATABASE=cctv_db
JWT_SECRET=your_jwt_secret
PYTHON_API_URL=http://localhost:8000/detect

# Python Service (.env)
MODEL_PATH=./models/
DEFAULT_CONFIDENCE=0.5
ALERT_WEBHOOK_URL=http://localhost:5000/api/alert
```

Dokumentasi ini menjelaskan korelasi lengkap antara semua komponen sistem CCTV Object Detection, mulai dari frontend hingga AI model processing.
