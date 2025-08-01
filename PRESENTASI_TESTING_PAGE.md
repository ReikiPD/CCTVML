# 📊 PRESENTASI FLOW PAGE TESTING - CCTV SYSTEM

## 🎯 OVERVIEW PRESENTASI

Dokumentasi ini menjelaskan secara detail flow, kegunaan kode, syntax, dan implementasi pada halaman testing untuk sistem CCTV Object Detection menggunakan **React/Next.js**, **Node.js/Express**, dan **Python FastAPI** dengan **YOLO AI Models**.

---

## 📋 DAFTAR ISI

1. [Arsitektur Sistem](#arsitektur-sistem)
2. [Technology Stack](#technology-stack)
3. [Flow Diagram](#flow-diagram)
4. [Analisis Kode Frontend](#analisis-kode-frontend)
5. [Analisis Kode Backend](#analisis-kode-backend)
6. [Syntax & Pattern Explanation](#syntax--pattern-explanation)
7. [Performance & Optimization](#performance--optimization)
8. [Error Handling](#error-handling)
9. [Security Implementation](#security-implementation)
10. [Demo & Testing](#demo--testing)

---

## 🏗️ ARSITEKTUR SISTEM

```mermaid
graph TB
    subgraph "Frontend Layer"
        A[React/Next.js Client]
        B[Camera API]
        C[Canvas Rendering]
    end

    subgraph "Backend Layer"
        D[Express.js Server]
        E[JWT Authentication]
        F[Multer File Upload]
    end

    subgraph "AI Service Layer"
        G[FastAPI Python Service]
        H[YOLO Models Cache]
        I[Object Detection Engine]
    end

    subgraph "Data Layer"
        J[PostgreSQL Database]
        K[File Storage]
    end

    A --> D
    B --> C
    C --> A
    D --> G
    G --> I
    I --> H
    D --> J
    F --> K
```

### **🔄 Data Flow Summary**

1. **User Interface** → Camera access & video streaming
2. **Frame Capture** → Canvas API untuk capture video frames
3. **API Communication** → HTTP POST dengan FormData ke backend
4. **Authentication** → JWT token validation
5. **File Processing** → Multer untuk handle file upload
6. **AI Processing** → Python FastAPI dengan YOLO models
7. **Database Storage** → PostgreSQL untuk logging detections
8. **Real-time Visualization** → Canvas rendering dengan bounding boxes

---

## 🛠️ TECHNOLOGY STACK

### **Frontend Technologies**

| Technology      | Version | Kegunaan                                            |
| --------------- | ------- | --------------------------------------------------- |
| **Next.js**     | 14.x    | React framework dengan SSR support                  |
| **React**       | 18.x    | UI library untuk component-based development        |
| **TypeScript**  | 5.x     | Type safety dan better developer experience         |
| **TailwindCSS** | 3.x     | Utility-first CSS framework                         |
| **Canvas API**  | Native  | 2D graphics rendering untuk detection visualization |

### **Backend Technologies**

| Technology       | Version | Kegunaan                                          |
| ---------------- | ------- | ------------------------------------------------- |
| **Node.js**      | 18.x    | JavaScript runtime untuk server-side              |
| **Express.js**   | 4.x     | Web framework untuk RESTful APIs                  |
| **Multer**       | 1.x     | Middleware untuk multipart/form-data file uploads |
| **jsonwebtoken** | 9.x     | JWT authentication implementation                 |
| **PostgreSQL**   | 15.x    | Relational database untuk data persistence        |

### **AI/ML Technologies**

| Technology     | Version | Kegunaan                                 |
| -------------- | ------- | ---------------------------------------- |
| **Python**     | 3.9+    | AI service development                   |
| **FastAPI**    | 0.100+  | High-performance API framework           |
| **YOLOv8/v10** | Latest  | State-of-the-art object detection models |
| **OpenCV**     | 4.x     | Computer vision library                  |
| **PyTorch**    | 2.x     | Deep learning framework                  |

---

## 🔄 FLOW DIAGRAM

### **1. Initialization Flow**

```mermaid
sequenceDiagram
    participant User
    participant Browser
    participant React
    participant LocalStorage
    participant Router

    User->>Browser: Navigate to /testing
    Browser->>React: Mount TestingPage Component
    React->>React: useEffect() Hook
    React->>LocalStorage: getItem("token")

    alt Token Valid
        LocalStorage-->>React: JWT Token
        React->>LocalStorage: getItem("aiModel")
        React->>LocalStorage: getItem("confidence")
        React->>React: setState with configurations
        Note over React: Page Ready
    else No Token
        React->>Router: router.push("/login")
        Router-->>Browser: Redirect to Login
    end
```

### **2. Camera & Detection Flow**

```mermaid
graph TD
    A[👤 User Clicks Start Camera] --> B[📱 Request Camera Permission]
    B --> C{🔐 Permission Status}

    C -->|✅ Granted| D[🎥 Start MediaStream]
    C -->|❌ Denied| E[⚠️ Show Error]

    D --> F[⏱️ Start Interval 700ms]
    F --> G[📸 Capture Frame]
    G --> H[🎨 Canvas Processing]
    H --> I[📦 Create FormData]
    I --> J[🚀 API Request]
    J --> K[🤖 AI Processing]
    K --> L[📊 Response & Visualization]
    L --> M[⏱️ Wait Next Interval]
    M --> G

    E --> N[🔄 Allow Retry]
```

---

## 💻 ANALISIS KODE FRONTEND

### **1. Component Structure & Imports**

```typescript
// Client-side rendering directive untuk Next.js
"use client";

// React hooks untuk state management dan lifecycle
import { useState, useEffect, useRef } from "react";
// Next.js router untuk programmatic navigation
import { useRouter } from "next/navigation";
// UI Components
import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";
```

**💡 Penjelasan Syntax:**

- `"use client"`: Menandakan komponen berjalan di browser (client-side)
- `useState`: Hook untuk state management reactive data
- `useEffect`: Hook untuk side effects dan lifecycle events
- `useRef`: Hook untuk DOM element references
- `useRouter`: Next.js hook untuk navigation control

### **2. TypeScript Type Definitions**

```typescript
// Definisi tipe data untuk hasil deteksi AI
type Detection = {
  label: string; // Nama objek (person, car, etc.)
  confidence: number; // Tingkat kepercayaan (0-1)
  box: [number, number, number, number]; // [x1, y1, x2, y2]
};
```

**💡 Kegunaan TypeScript:**

- **Type Safety**: Mencegah runtime errors
- **IntelliSense**: Auto-completion di IDE
- **Code Documentation**: Self-documenting code
- **Refactoring**: Safe code changes

### **3. State Management**

```typescript
// Authentication state
const [token, setToken] = useState<string | null>(null);

// UI states
const [streaming, setStreaming] = useState(false);
const [error, setError] = useState("");
const [detections, setDetections] = useState<Detection[]>([]);

// Configuration states
const [model, setModel] = useState("yolov8n");
const [confidence, setConfidence] = useState(0.5);

// DOM references
const videoRef = useRef<HTMLVideoElement>(null);
const canvasRef = useRef<HTMLCanvasElement>(null);
const intervalRef = useRef<NodeJS.Timeout | null>(null);
```

**💡 State Design Patterns:**

- **Separation of Concerns**: Auth, UI, Config, DOM refs terpisah
- **Type Safety**: Explicit typing untuk setiap state
- **Reactive Updates**: Otomatis re-render saat state berubah
- **Performance**: useRef untuk DOM access tanpa re-render

### **4. Authentication & Security**

```typescript
useEffect(() => {
  if (typeof window !== "undefined") {
    const savedToken = localStorage.getItem("token");
    if (!savedToken) {
      router.push("/login");
      return;
    }
    setToken(savedToken);
    setModel(localStorage.getItem("aiModel") || "yolov8n");
    setConfidence(parseFloat(localStorage.getItem("confidence") || "0.5"));
  }
}, [router]);
```

**💡 Security Implementation:**

- **Client-side Check**: Validasi token di browser
- **Automatic Redirect**: Guard untuk protected routes
- **localStorage**: Persistent storage untuk user settings
- **Fallback Values**: Default configuration jika tidak ada

### **5. Camera API Integration**

```typescript
const startCamera = async () => {
  try {
    // Request camera access dengan Web API
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
    });

    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }

    setStreaming(true);
    setError("");

    // Start detection interval
    intervalRef.current = setInterval(captureFrameAndDetect, 700);
  } catch (err) {
    console.error("Camera error:", err);
    setError("Tidak bisa mengakses kamera");
  }
};
```

**💡 Web API Features:**

- **getUserMedia()**: Modern camera access API
- **Promise-based**: Async/await for better error handling
- **Stream Management**: MediaStream object untuk video control
- **Error Handling**: Try-catch untuk user feedback

### **6. Canvas Processing & Computer Vision**

```typescript
const captureFrameAndDetect = async () => {
  if (!videoRef.current || !canvasRef.current || !token) return;

  const video = videoRef.current;
  const canvas = canvasRef.current;

  // Set canvas dimensions to match video
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Capture current video frame
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  // Convert to blob for API upload
  canvas.toBlob(async (blob) => {
    if (!blob) return;

    const form = new FormData();
    form.append("file", blob, "frame.jpg");
    form.append("model", model);
    form.append("confidence", confidence.toString());

    // Send to backend API
    const res = await fetch("http://localhost:5000/api/detect", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });

    // Process response and visualize
    if (res.ok) {
      const data = await res.json();
      const dets: Detection[] = data.detections || [];
      setDetections(dets);

      // Redraw with detection boxes
      visualizeDetections(ctx, video, dets);
    }
  }, "image/jpeg");
};
```

**💡 Canvas API Techniques:**

- **Frame Capture**: `drawImage()` untuk ambil video frame
- **Blob Conversion**: `toBlob()` untuk file upload
- **2D Context**: Rendering context untuk drawing operations
- **Real-time Processing**: Interval-based continuous capture

### **7. Real-time Visualization**

```typescript
// Visualization function (extracted from main function)
const visualizeDetections = (ctx, video, detections) => {
  // Redraw video frame
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  // Draw counter
  ctx.fillStyle = "yellow";
  ctx.font = "16px Arial";
  ctx.fillText(`👥 People detected: ${detections.length}`, 10, 20);

  // Draw bounding boxes
  detections.forEach((det) => {
    const [x1, y1, x2, y2] = det.box;
    const w = x2 - x1;
    const h = y2 - y1;

    // Rectangle border
    ctx.strokeStyle = "lime";
    ctx.lineWidth = 2;
    ctx.strokeRect(x1, y1, w, h);

    // Label background
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(x1, y1 - 20, 150, 20);

    // Label text
    ctx.fillStyle = "lime";
    ctx.font = "14px Arial";
    ctx.fillText(
      `${det.label} ${Math.round(det.confidence * 100)}%`,
      x1 + 4,
      y1 - 5
    );
  });
};
```

**💡 Computer Graphics Concepts:**

- **Coordinate System**: Canvas 2D coordinate system
- **Drawing Primitives**: Rectangle, text, colors
- **Layering**: Background → boxes → labels
- **Real-time Updates**: Frame-by-frame rendering

---

## 🔧 ANALISIS KODE BACKEND

### **1. Express.js API Structure**

```javascript
// detectController.js
const detect = async (req, res) => {
  try {
    // 1. Authentication check (handled by middleware)
    const userId = req.user.user_id;

    // 2. File upload (handled by multer middleware)
    const imagePath = req.file.path;
    const { model = "yolov8n", confidence = 0.5 } = req.body;

    // 3. Call Python AI service
    const pythonResponse = await axios.post("http://localhost:8000/detect", {
      image_path: imagePath,
      model: model,
      confidence: parseFloat(confidence),
    });

    // 4. Process results
    const detections = pythonResponse.data.detections || [];

    // 5. Database logging
    await pool.query(
      "INSERT INTO detections (user_id, image_path, detections, model_used) VALUES ($1, $2, $3, $4)",
      [userId, imagePath, JSON.stringify(detections), model]
    );

    // 6. Response
    res.json({
      success: true,
      detections: detections,
      total_detected: detections.length,
      model_used: model,
      confidence_threshold: confidence,
    });
  } catch (error) {
    console.error("Detection error:", error);
    res.status(500).json({
      error: "Detection failed",
      details: error.message,
    });
  }
};
```

**💡 Backend Design Patterns:**

- **Middleware Pattern**: Authentication & file upload
- **Service Layer**: Separation antara controller dan AI service
- **Error Handling**: Try-catch dengan proper HTTP status codes
- **Database Integration**: Async database operations
- **API Contract**: Consistent JSON response format

### **2. Multer File Upload**

```javascript
// uploadMiddleware.js
const multer = require("multer");
const path = require("path");

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/"); // Save to uploads directory
  },
  filename: function (req, file, cb) {
    // Generate unique filename
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + "-" + uniqueSuffix + ".jpg");
  },
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Only allow image files
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files allowed"), false);
    }
  },
});
```

**💡 File Upload Features:**

- **Disk Storage**: File disimpan ke filesystem
- **Unique Naming**: Timestamp + random untuk avoid conflicts
- **File Validation**: Type checking dan size limits
- **Error Handling**: Proper error messages untuk client

---

## 🤖 ANALISIS KODE PYTHON AI SERVICE

### **1. FastAPI Service Structure**

```python
# recog_api.py
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import uvicorn
from recog import ObjectDetector

app = FastAPI()
detector = ObjectDetector()  # Global instance with model caching

class DetectionRequest(BaseModel):
    image_path: str
    model: str = "yolov8n"
    confidence: float = 0.5

@app.post("/detect")
async def detect_objects(request: DetectionRequest):
    try:
        detections = detector.detect_from_image(
            request.image_path,
            request.model,
            request.confidence
        )

        return {
            "success": True,
            "detections": detections,
            "total": len(detections),
            "model": request.model,
            "confidence": request.confidence
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

### **2. YOLO Model Management**

```python
# recog.py
from ultralytics import YOLO
import cv2

class ObjectDetector:
    def __init__(self):
        # Model cache untuk performance
        self.models = {}

    def detect_from_image(self, image_path, model_name='yolov8n', confidence=0.5):
        # Load model if not cached
        if model_name not in self.models:
            model_path = f"{model_name}.pt"
            self.models[model_name] = YOLO(model_path)
            print(f"Model {model_name} loaded and cached")

        model = self.models[model_name]

        # Run inference
        results = model(image_path, conf=confidence)

        # Process results
        detections = []
        for result in results:
            boxes = result.boxes
            if boxes is not None:
                for box in boxes:
                    detection = {
                        'label': model.names[int(box.cls[0])],
                        'confidence': float(box.conf[0]),
                        'box': box.xyxy[0].tolist()  # [x1, y1, x2, y2]
                    }
                    detections.append(detection)

        return detections
```

**💡 AI Service Features:**

- **Model Caching**: Avoid reload overhead
- **Multiple Models**: Support different YOLO versions
- **Confidence Filtering**: Adjustable detection threshold
- **Coordinate Conversion**: Consistent output format

---

## 📝 SYNTAX & PATTERN EXPLANATION

### **1. JavaScript/TypeScript Patterns**

#### **Async/Await Pattern**

```typescript
// ❌ Callback Hell
getUserMedia(constraints, function (stream) {
  setupVideo(stream, function () {
    startDetection(function () {
      // nested callbacks...
    });
  });
});

// ✅ Modern Async/Await
const startCamera = async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    await setupVideo(stream);
    await startDetection();
  } catch (error) {
    handleError(error);
  }
};
```

#### **Destructuring Assignment**

```typescript
// ❌ Traditional access
const x1 = detection.box[0];
const y1 = detection.box[1];
const x2 = detection.box[2];
const y2 = detection.box[3];

// ✅ Destructuring
const [x1, y1, x2, y2] = detection.box;
```

#### **Optional Chaining**

```typescript
// ❌ Verbose null checking
if (videoRef.current && videoRef.current.srcObject) {
  const tracks = videoRef.current.srcObject.getTracks();
}

// ✅ Optional chaining
const tracks = videoRef.current?.srcObject?.getTracks();
```

### **2. React Patterns**

#### **Custom Hooks Pattern**

```typescript
// Custom hook untuk camera management
const useCamera = () => {
  const [streaming, setStreaming] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const startCamera = async () => {
    // implementation
  };

  const stopCamera = () => {
    // implementation
  };

  return { streaming, videoRef, startCamera, stopCamera };
};

// Usage in component
const TestingPage = () => {
  const { streaming, videoRef, startCamera, stopCamera } = useCamera();
  // component logic
};
```

#### **Compound Component Pattern**

```typescript
// Flexible component composition
<CameraContainer>
  <CameraVideo ref={videoRef} />
  <CameraOverlay ref={canvasRef} />
  <CameraControls onStart={startCamera} onStop={stopCamera} />
</CameraContainer>
```

### **3. Python Patterns**

#### **Singleton Pattern untuk Model Cache**

```python
class ModelManager:
    _instance = None
    _models = {}

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def get_model(self, model_name):
        if model_name not in self._models:
            self._models[model_name] = YOLO(f"{model_name}.pt")
        return self._models[model_name]
```

#### **Context Manager untuk Resource Management**

```python
from contextlib import contextmanager

@contextmanager
def detection_session(model_name):
    model = load_model(model_name)
    try:
        yield model
    finally:
        # cleanup if needed
        pass

# Usage
with detection_session("yolov8n") as model:
    results = model.detect(image)
```

---

## ⚡ PERFORMANCE & OPTIMIZATION

### **1. Frontend Optimizations**

#### **Interval Management**

```typescript
// ✅ Proper interval cleanup
useEffect(() => {
  return () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
  };
}, []);

// ✅ Adaptive interval based on performance
const adaptiveInterval = () => {
  const performance = measurePerformance();
  const interval = performance.good ? 500 : 1000;
  return interval;
};
```

#### **Canvas Optimization**

```typescript
// ✅ Efficient canvas operations
const optimizedDrawing = (ctx, detections) => {
  // Batch draw operations
  ctx.beginPath();
  detections.forEach((det) => {
    const [x1, y1, x2, y2] = det.box;
    ctx.rect(x1, y1, x2 - x1, y2 - y1);
  });
  ctx.stroke();

  // Use requestAnimationFrame for smooth animations
  requestAnimationFrame(() => {
    // animation code
  });
};
```

### **2. Backend Optimizations**

#### **Connection Pooling**

```javascript
// Database connection pool
const pool = new Pool({
  user: "username",
  host: "localhost",
  database: "cctv_db",
  password: "password",
  port: 5432,
  max: 20, // Maximum connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
```

#### **Response Caching**

```javascript
// Simple memory cache for frequent requests
const cache = new Map();

const getCachedResult = (key, ttl = 60000) => {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < ttl) {
    return cached.data;
  }
  return null;
};
```

### **3. AI Service Optimizations**

#### **Model Warm-up**

```python
# Pre-load models at startup
async def startup_event():
    models = ["yolov8n", "yolov8s", "yolov8m"]
    for model_name in models:
        detector.load_model(model_name)
        print(f"Model {model_name} warmed up")

app.add_event_handler("startup", startup_event)
```

---

## 🛡️ ERROR HANDLING

### **1. Frontend Error Boundaries**

```typescript
// Error boundary untuk React components
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Component error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <h1>Something went wrong.</h1>;
    }
    return this.props.children;
  }
}
```

### **2. API Error Handling**

```typescript
// Robust API error handling
const apiCall = async (url, options) => {
  try {
    const response = await fetch(url, options);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    if (error instanceof TypeError) {
      // Network error
      throw new Error("Network connection failed");
    } else if (error.name === "AbortError") {
      // Request cancelled
      throw new Error("Request was cancelled");
    } else {
      // Other errors
      throw error;
    }
  }
};
```

---

## 🔐 SECURITY IMPLEMENTATION

### **1. JWT Authentication Flow**

```mermaid
sequenceDiagram
    participant Client
    participant Frontend
    participant Backend
    participant Database

    Client->>Frontend: Login credentials
    Frontend->>Backend: POST /api/login
    Backend->>Database: Verify user
    Database-->>Backend: User data
    Backend->>Backend: Generate JWT
    Backend-->>Frontend: JWT token
    Frontend->>Frontend: Store in localStorage

    Note over Frontend: For each API call
    Frontend->>Backend: Request with Authorization header
    Backend->>Backend: Verify JWT
    Backend-->>Frontend: Protected resource
```

### **2. Security Best Practices**

```typescript
// ✅ Secure token storage
const tokenManager = {
  set: (token: string) => {
    // Use httpOnly cookies in production
    localStorage.setItem("token", token);
  },

  get: (): string | null => {
    return localStorage.getItem("token");
  },

  remove: () => {
    localStorage.removeItem("token");
  },

  isValid: (token: string): boolean => {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      return payload.exp > Date.now() / 1000;
    } catch {
      return false;
    }
  },
};
```

---

## 📊 DEMO & TESTING

### **1. Test Scenarios**

| Test Case               | Input                      | Expected Output                       |
| ----------------------- | -------------------------- | ------------------------------------- |
| **Valid Camera Access** | User clicks "Start Camera" | Video stream starts, detection begins |
| **Invalid Token**       | Expired JWT                | Redirect to login page                |
| **Network Error**       | API server down            | Error message, graceful degradation   |
| **No Camera**           | No camera device           | Clear error message                   |
| **High Confidence**     | confidence = 0.9           | Only high-confidence detections       |
| **Multiple Objects**    | Complex scene              | Multiple bounding boxes               |

### **2. Performance Metrics**

```typescript
// Performance monitoring
const performanceMonitor = {
  startTime: 0,

  start: () => {
    performanceMonitor.startTime = performance.now();
  },

  end: (operation: string) => {
    const duration = performance.now() - performanceMonitor.startTime;
    console.log(`${operation} took ${duration.toFixed(2)}ms`);

    // Send to analytics if needed
    if (duration > 1000) {
      console.warn(`Slow operation detected: ${operation}`);
    }
  },
};

// Usage
performanceMonitor.start();
await captureFrameAndDetect();
performanceMonitor.end("Frame detection");
```

### **3. Debug Tools**

```typescript
// Debug panel component
const DebugPanel = ({ detections, performance }) => {
  const [isVisible, setIsVisible] = useState(false);

  if (!isVisible) return null;

  return (
    <div className="debug-panel">
      <h3>Debug Information</h3>
      <div>Detections: {detections.length}</div>
      <div>Last API call: {performance.lastApiCall}ms</div>
      <div>Memory usage: {performance.memoryUsage}MB</div>
      <pre>{JSON.stringify(detections, null, 2)}</pre>
    </div>
  );
};
```

---

## 🎯 KESIMPULAN PRESENTASI

### **Key Points untuk Presentasi:**

1. **Architecture Overview**: Multi-layer system dengan clear separation of concerns
2. **Technology Stack**: Modern web technologies dengan AI integration
3. **Real-time Processing**: Efficient camera capture dan AI detection
4. **Performance**: Optimized untuk real-time experience
5. **Security**: JWT authentication dan proper error handling
6. **Scalability**: Cacheable models dan connection pooling
7. **User Experience**: Responsive UI dengan real-time feedback

### **Technical Highlights:**

- **Frontend**: React hooks, Canvas API, TypeScript type safety
- **Backend**: Express middleware, async/await patterns, database integration
- **AI Service**: YOLO models, FastAPI, model caching
- **Performance**: 700ms interval, ~1.4 FPS detection rate
- **Security**: JWT tokens, input validation, error boundaries

### **Demo Flow:**

1. Show authentication check
2. Demonstrate camera access
3. Real-time detection in action
4. Different confidence levels
5. Multiple object detection
6. Error handling scenarios
7. Performance metrics

---

_Dokumentasi ini siap untuk presentasi dengan flow yang jelas, penjelasan teknis yang detail, dan contoh kode yang dapat dipahami._
