# DOKUMENTASI FLOW TESTING MODEL LIVE CAMERA

## OVERVIEW TESTING FLOW

Halaman Testing Model Live Camera adalah fitur untuk menguji **real-time object detection** menggunakan kamera perangkat user. Flow ini melibatkan **capture frame dari kamera** → **kirim ke backend** → **proses dengan Python API** → **tampilkan hasil detection** dengan bounding box overlay.

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   USER CAMERA   │────│   FRONTEND      │────│    BACKEND      │────│  PYTHON API     │
│                 │    │   (React)       │    │   (Node.js)     │    │   (FastAPI)     │
│ - Video Stream  │    │ - Canvas        │    │ - Multer        │    │ - YOLO Model    │
│ - Frame Capture │    │ - FormData      │    │ - File Upload   │    │ - Detection     │
└─────────────────┘    └─────────────────┘    └─────────────────┘    └─────────────────┘
```

---

## 🚀 STEP-BY-STEP FLOW ANALYSIS

### **STEP 1: PAGE INITIALIZATION & AUTH CHECK**

#### **Frontend: Component Mount & Authentication**

```tsx
// ========== COMPONENT INITIALIZATION ==========
export default function TestingPage() {
  const router = useRouter();
  const [streaming, setStreaming] = useState(false); // Status kamera streaming
  const [token, setToken] = useState<string | null>(null); // JWT token untuk auth
  const [model, setModel] = useState("yolov8n"); // AI model selection
  const [confidence, setConfidence] = useState(0.5); // Detection confidence threshold

  // ========== AUTH CHECK ON MOUNT ==========
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedToken = localStorage.getItem("token"); // Ambil JWT dari localStorage
      if (!savedToken) {
        router.push("/login"); // Redirect ke login jika no token
        return;
      }
      setToken(savedToken); // Set token untuk API calls
      setModel(localStorage.getItem("aiModel") || "yolov8n"); // Load saved model preference
      setConfidence(parseFloat(localStorage.getItem("confidence") || "0.5")); // Load confidence
    }
  }, [router]);
}
```

**What Happens:**

1. **Component Mount**: React component di-render pertama kali
2. **Client-Side Check**: Pastikan di browser (bukan server-side)
3. **Token Validation**: Ambil JWT token dari localStorage
4. **Authentication Gate**: Jika tidak ada token → redirect ke `/login`
5. **Load Preferences**: Ambil saved AI model dan confidence settings
6. **State Initialization**: Set semua state variables untuk UI

---

### **STEP 2: CAMERA ACCESS & STREAM INITIALIZATION**

#### **Frontend: Camera Permission & Stream Setup**

```tsx
// ========== START CAMERA FUNCTION ==========
const startCamera = async () => {
  try {
    // ========== REQUEST CAMERA PERMISSION ==========
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });

    // ========== ATTACH STREAM TO VIDEO ELEMENT ==========
    if (videoRef.current) {
      videoRef.current.srcObject = stream; // Set MediaStream ke video element
    }

    // ========== UPDATE UI STATE ==========
    setStreaming(true); // Update streaming status
    setError(""); // Clear any previous errors

    // ========== START DETECTION INTERVAL ==========
    intervalRef.current = setInterval(captureFrameAndDetect, 700); // Capture every 700ms
  } catch (err) {
    console.error("Camera error:", err);
    setError("Tidak bisa mengakses kamera"); // Display user-friendly error
  }
};
```

**What Happens:**

1. **Browser Permission**: Request camera access dari user
2. **MediaStream Creation**: Browser membuat video stream dari camera
3. **Video Element Binding**: Attach stream ke HTML `<video>` element
4. **UI State Update**: Update status streaming menjadi `true`
5. **Detection Timer**: Start interval timer untuk capture frame setiap 700ms
6. **Error Handling**: Jika gagal access camera, tampilkan error message

#### **Browser Level Process:**

```
User Click "Start Camera"
    ↓
Browser Permission Dialog
    ↓
User Grants Permission
    ↓
Camera Hardware Access
    ↓
MediaStream Created
    ↓
Video Element Displays Live Feed
    ↓
Interval Timer Starts (700ms)
```

---

### **STEP 3: FRAME CAPTURE & CANVAS PROCESSING**

#### **Frontend: Video Frame to Image Conversion**

```tsx
// ========== CAPTURE FRAME AND DETECT FUNCTION ==========
const captureFrameAndDetect = async () => {
  if (!videoRef.current || !canvasRef.current || !token) return;

  // ========== GET VIDEO AND CANVAS REFERENCES ==========
  const video = videoRef.current; // HTML video element dengan live stream
  const canvas = canvasRef.current; // HTML canvas untuk frame capture

  // ========== SET CANVAS DIMENSIONS TO MATCH VIDEO ==========
  canvas.width = video.videoWidth; // Set canvas width = video resolution width
  canvas.height = video.videoHeight; // Set canvas height = video resolution height

  // ========== GET CANVAS 2D CONTEXT ==========
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // ========== DRAW CURRENT VIDEO FRAME TO CANVAS ==========
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height); // Copy video frame ke canvas
};
```

**What Happens:**

1. **Validation Check**: Pastikan video, canvas, dan token tersedia
2. **Canvas Sizing**: Set canvas dimensions sesuai video resolution
3. **Context Access**: Get 2D rendering context dari canvas
4. **Frame Drawing**: Copy current video frame ke canvas sebagai static image
5. **Image Data Ready**: Canvas sekarang berisi snapshot dari video frame

#### **Technical Details:**

```
Live Video Stream (MediaStream)
    ↓
HTML <video> element (real-time display)
    ↓
Canvas.drawImage() (frame capture)
    ↓
HTML <canvas> element (static image)
    ↓
Ready for blob conversion
```

---

### **STEP 4: IMAGE BLOB CREATION & FORM DATA PREPARATION**

#### **Frontend: Canvas to Blob Conversion**

```tsx
// ========== CONVERT CANVAS TO BLOB ==========
canvas.toBlob(async (blob) => {
  if (!blob) return;

  // ========== CREATE FORM DATA FOR API REQUEST ==========
  const form = new FormData();
  form.append("file", blob, "frame.jpg"); // Add image blob sebagai file
  form.append("model", model); // Add selected AI model
  form.append("confidence", confidence.toString()); // Add confidence threshold

  // ========== PROCEED TO API CALL ==========
  // ... (next step)
}, "image/jpeg");
```

**What Happens:**

1. **Blob Conversion**: Canvas data di-convert menjadi JPEG blob
2. **FormData Creation**: Buat FormData object untuk multipart upload
3. **File Attachment**: Attach blob sebagai file dengan nama "frame.jpg"
4. **Model Parameters**: Include AI model dan confidence settings
5. **Ready for Upload**: FormData siap untuk dikirim ke backend

#### **Data Transformation:**

```
Canvas ImageData
    ↓
canvas.toBlob("image/jpeg")
    ↓
Binary JPEG Blob
    ↓
FormData.append("file", blob)
    ↓
Multipart Form Data
    ↓
Ready for HTTP POST
```

---

### **STEP 5: API REQUEST TO BACKEND**

#### **Frontend: HTTP Request to Detection Endpoint**

```tsx
// ========== SEND REQUEST TO BACKEND API ==========
try {
  const res = await fetch("http://localhost:5000/api/detect", {
    method: "POST", // HTTP POST method
    headers: { Authorization: `Bearer ${token}` }, // JWT token for authentication
    body: form, // FormData with image and parameters
  });

  if (!res.ok) return; // Exit jika response tidak OK

  // ========== PARSE API RESPONSE ==========
  const data = await res.json(); // Parse JSON response
  const dets: Detection[] = data.detections || []; // Extract detections array
  setDetections(dets); // Update state dengan results

  // ========== PROCEED TO VISUALIZATION ==========
  // ... (next step)
} catch (err) {
  console.error("Detection error:", err); // Log any network/API errors
}
```

**What Happens:**

1. **HTTP POST Request**: Kirim FormData ke backend endpoint `/api/detect`
2. **JWT Authentication**: Include Bearer token di Authorization header
3. **Response Validation**: Check apakah response status OK
4. **JSON Parsing**: Parse response body menjadi JavaScript object
5. **Data Extraction**: Ambil array detections dari response
6. **State Update**: Update React state dengan detection results

---

### **STEP 6: BACKEND PROCESSING**

#### **Backend: Route Handler (detectRoutes.js)**

```javascript
// ========== ROUTE DEFINITION ==========
router.post("/detect", uploadSingle, detectController.detect);
```

#### **Backend: Multer Middleware (uploadMiddleware.js)**

```javascript
// ========== FILE UPLOAD MIDDLEWARE ==========
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/"); // Save ke folder uploads/
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + "-" + uniqueSuffix + ext); // Generate unique filename
  },
});

const upload = multer({ storage, fileFilter });
exports.uploadSingle = upload.single("file"); // Handle single file dengan field "file"
```

#### **Backend: Detection Controller (detectController.js)**

```javascript
// ========== DETECTION CONTROLLER ==========
exports.detect = async (req, res) => {
  try {
    // ========== FILE VALIDATION ==========
    if (!req.file)
      return res.status(400).json({ error: "Tidak ada file yang dikirim" });

    // ========== PREPARE FORM DATA FOR PYTHON API ==========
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
    const timestamp_sec = Math.floor(Date.now() / 1000);
    for (const det of detections) {
      await db.query(
        "INSERT INTO detections (timestamp_sec, boxes) VALUES ($1, $2)",
        [timestamp_sec, JSON.stringify(det)]
      );
    }

    // ========== CLEANUP TEMP FILE ==========
    fs.unlinkSync(req.file.path);

    // ========== RETURN RESPONSE ==========
    return res.json({ success: true, adaOrang, detections });
  } catch (err) {
    // Error handling
  }
};
```

**What Happens:**

1. **Route Matching**: Express route `/api/detect` dengan POST method
2. **Multer Processing**: File di-save ke `uploads/` folder dengan unique name
3. **File Validation**: Check apakah file successfully uploaded
4. **FormData Creation**: Buat new FormData untuk forward ke Python API
5. **Python API Call**: HTTP POST ke FastAPI dengan file attachment
6. **Response Processing**: Parse detection results dari Python response
7. **Database Logging**: Save detection results ke PostgreSQL untuk history
8. **File Cleanup**: Delete temporary uploaded file
9. **JSON Response**: Return detection results ke frontend

---

### **STEP 7: PYTHON API PROCESSING**

#### **Python: FastAPI Endpoint (recog_api.py)**

```python
# ========== DETECTION ENDPOINT ==========
@app.post("/detect/")
async def detect_image(
    file: UploadFile = File(...),
    confidence: float = Query(0.5, ge=0.0, le=1.0)
):
    # ========== TEMPORARY FILE HANDLING ==========
    tmp_dir = Path(tempfile.mkdtemp())
    tmp_path = tmp_dir / file.filename

    try:
        # ========== SAVE UPLOADED FILE ==========
        with tmp_path.open("wb") as f:
            shutil.copyfileobj(file.file, f)

        # ========== RUN YOLO DETECTION ==========
        detections = detector.detect_from_image(str(tmp_path), confidence)

        # ========== RETURN RESULTS ==========
        return JSONResponse(content={"detections": detections})
    finally:
        # ========== CLEANUP ==========
        tmp_path.unlink(missing_ok=True)
        tmp_dir.rmdir()
```

#### **Python: YOLO Detection Core (recog.py)**

```python
# ========== YOLO DETECTION METHOD ==========
def detect_from_image(self, image_path: str, confidence: float = 0.5):
    # ========== GET CURRENT MODEL ==========
    model = self.models[self.current_model]          # Get cached YOLO model

    # ========== RUN INFERENCE ==========
    results = model(image_path, conf=confidence)     # YOLO inference on image
    detections = []

    # ========== PROCESS RESULTS ==========
    for r in results:
        for box in r.boxes:
            xyxy = box.xyxy[0].tolist()              # Bounding box coordinates
            conf = float(box.conf[0])                # Confidence score
            cls = int(box.cls[0])                    # Class index
            label = model.names[cls]                 # Class label name

            if conf >= confidence:
                detections.append({
                    "label": label,
                    "confidence": round(conf, 2),
                    "box": [round(xyxy[0], 2), round(xyxy[1], 2),
                           round(xyxy[2], 2), round(xyxy[3], 2)]
                })

    return detections
```

**What Happens:**

1. **File Reception**: FastAPI receive uploaded file dari Node.js backend
2. **Temporary Storage**: Save file ke temporary directory
3. **YOLO Model Access**: Get cached YOLO model instance
4. **AI Inference**: Run object detection pada image
5. **Result Processing**: Extract bounding boxes, confidence scores, dan labels
6. **Data Formatting**: Format results sebagai structured JSON
7. **Response Return**: Send detection results back ke Node.js
8. **Cleanup**: Delete temporary files

---

### **STEP 8: FRONTEND VISUALIZATION**

#### **Frontend: Drawing Detection Results**

```tsx
// ========== REDRAW CANVAS WITH DETECTIONS ==========
ctx.drawImage(video, 0, 0, canvas.width, canvas.height); // Redraw current frame

// ========== DRAW DETECTION COUNTER ==========
ctx.fillStyle = "yellow";
ctx.font = "16px Arial";
ctx.fillText(`👥 People detected: ${dets.length}`, 10, 20); // Show detection count

// ========== DRAW BOUNDING BOXES ==========
dets.forEach((det) => {
  const [x1, y1, x2, y2] = det.box; // Extract box coordinates
  const w = x2 - x1; // Calculate width
  const h = y2 - y1; // Calculate height

  // ========== DRAW RECTANGLE OUTLINE ==========
  ctx.strokeStyle = "lime";
  ctx.lineWidth = 2;
  ctx.strokeRect(x1, y1, w, h); // Draw bounding box

  // ========== DRAW LABEL BACKGROUND ==========
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(x1, y1 - 20, 150, 20); // Semi-transparent background

  // ========== DRAW LABEL TEXT ==========
  ctx.fillStyle = "lime";
  ctx.font = "14px Arial";
  ctx.fillText(
    `${det.label} ${Math.round(det.confidence * 100)}%`, // Label dengan confidence percentage
    x1 + 4,
    y1 - 5
  );
});
```

**What Happens:**

1. **Canvas Refresh**: Redraw current video frame ke canvas
2. **Detection Counter**: Display total number of detections
3. **Bounding Box Loop**: Iterate setiap detection result
4. **Box Coordinates**: Calculate position dan size dari bounding box
5. **Rectangle Drawing**: Draw lime-colored outline around detected objects
6. **Label Background**: Draw semi-transparent background untuk text
7. **Label Text**: Display object class dan confidence percentage
8. **Visual Overlay**: User sees real-time detections overlaid pada video

---

## 🔄 COMPLETE DATA FLOW DIAGRAM

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                FRONTEND FLOW                                     │
├─────────────────────────────────────────────────────────────────────────────────┤
│ 1. User clicks "Start Camera"                                                  │
│ 2. navigator.mediaDevices.getUserMedia() → Camera Access                       │
│ 3. MediaStream → HTML <video> element                                          │
│ 4. setInterval(captureFrameAndDetect, 700) → Every 700ms                      │
│ 5. ctx.drawImage(video, canvas) → Frame capture                               │
│ 6. canvas.toBlob() → JPEG conversion                                           │
│ 7. FormData.append() → Multipart preparation                                  │
│ 8. fetch("/api/detect") + JWT token → HTTP POST                               │
└─────────────────────────────────────────────────────────────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                               BACKEND FLOW                                      │
├─────────────────────────────────────────────────────────────────────────────────┤
│ 1. Express route "/api/detect" → Route matching                                │
│ 2. uploadSingle middleware → Multer file processing                            │
│ 3. File saved to "uploads/" → Temporary storage                                │
│ 4. FormData creation → Prepare for Python API                                 │
│ 5. axios.post(PYTHON_API_URL) → Forward to FastAPI                            │
│ 6. Response processing → Parse detection results                               │
│ 7. Database INSERT → Save to PostgreSQL                                        │
│ 8. fs.unlinkSync() → Cleanup temp file                                         │
│ 9. res.json() → Return to frontend                                             │
└─────────────────────────────────────────────────────────────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                             PYTHON API FLOW                                     │
├─────────────────────────────────────────────────────────────────────────────────┤
│ 1. FastAPI "/detect/" endpoint → Receive file                                  │
│ 2. tempfile.mkdtemp() → Create temp directory                                  │
│ 3. shutil.copyfileobj() → Save uploaded file                                  │
│ 4. detector.detect_from_image() → Call YOLO                                   │
│ 5. model(image_path) → YOLO inference                                          │
│ 6. box.xyxy, box.conf, box.cls → Extract results                              │
│ 7. JSON formatting → Structure response                                        │
│ 8. JSONResponse() → Return to Node.js                                          │
│ 9. File cleanup → Delete temp files                                            │
└─────────────────────────────────────────────────────────────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                            FRONTEND VISUALIZATION                               │
├─────────────────────────────────────────────────────────────────────────────────┤
│ 1. Parse JSON response → Extract detections array                              │
│ 2. setDetections(dets) → Update React state                                    │
│ 3. ctx.drawImage() → Redraw current frame                                      │
│ 4. forEach(detection) → Loop through results                                   │
│ 5. ctx.strokeRect() → Draw bounding boxes                                      │
│ 6. ctx.fillText() → Draw labels + confidence                                   │
│ 7. Visual overlay → User sees real-time detections                             │
│ 8. Wait 700ms → Repeat cycle                                                   │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## ⏱️ TIMING & PERFORMANCE

### **Cycle Timing Breakdown**

```
Total Cycle Time: ~1000-1500ms
├── Frame Capture: ~10-20ms
├── Blob Conversion: ~50-100ms
├── HTTP Request: ~100-300ms
├── Backend Processing: ~50-100ms
├── Python API Call: ~200-500ms
├── YOLO Inference: ~300-800ms
├── Response Return: ~100-200ms
└── Canvas Drawing: ~10-50ms
```

### **Performance Optimizations**

1. **700ms Interval**: Balance between real-time dan server load
2. **JPEG Compression**: Reduce file size untuk faster upload
3. **Model Caching**: YOLO models loaded once di Python service
4. **Connection Pooling**: Database connections reused
5. **File Cleanup**: Prevent disk space accumulation

---

## 🔒 SECURITY & AUTHENTICATION

### **Security Measures**

1. **JWT Authentication**: Setiap API call memerlukan valid token
2. **File Type Validation**: Hanya accept image formats
3. **File Size Limits**: Prevent abuse dengan size restrictions
4. **Temporary Storage**: Files auto-deleted setelah processing
5. **CORS Configuration**: Restrict cross-origin access

### **Authentication Flow**

```
localStorage.getItem("token")
    ↓
Include in Authorization header
    ↓
Backend JWT verification
    ↓
Access granted to protected endpoints
```

---

## 🎯 ERROR HANDLING

### **Frontend Error Scenarios**

```tsx
// Camera access denied
catch (err) {
  setError("Tidak bisa mengakses kamera");
}

// API call failed
if (!res.ok) return;

// Detection processing error
catch (err) {
  console.error("Detection error:", err);
}
```

### **Backend Error Scenarios**

```javascript
// No file uploaded
if (!req.file)
  return res.status(400).json({ error: "Tidak ada file yang dikirim" });

// Python API connection failed
if (err.code === "ECONNREFUSED") {
  return res.status(503).json({ error: "Python API tidak dapat diakses" });
}
```

### **Python Error Scenarios**

```python
# Model file not found
if not model_path.exists():
    raise FileNotFoundError(f"Model file {model_name}.pt not found")

# Invalid image format
if not ret:
    raise HTTPException(status_code=400, detail="Could not read frame")
```

---

## 📊 MONITORING & LOGGING

### **Frontend Logging**

- Console logs untuk debugging
- Error state management
- Performance timing (optional)

### **Backend Logging**

```javascript
console.log("📤 Mengirim file untuk deteksi:", {
  filename: req.file.originalname,
  size: req.file.size,
  mimetype: req.file.mimetype,
});
```

### **Python Logging**

```python
print(f"Processing image: {file.filename}")
print(f"Detections found: {len(detections)}")
```

### **Database Logging**

- Setiap detection di-save ke database
- Timestamp dan detection data
- Historical analysis dan statistics

---

## 🚀 DEPLOYMENT CONSIDERATIONS

### **Development Environment**

```bash
# Frontend
npm run dev              # Next.js dev server (port 3000)

# Backend
npm run server          # Nodemon auto-reload (port 5000)

# Python Service
uvicorn recog_api:app --reload --port 8000
```

### **Production Environment**

```bash
# Frontend
npm run build && npm start

# Backend
npm start

# Python Service
uvicorn recog_api:app --host 0.0.0.0 --port 8000
```

### **Environment Variables**

```bash
# Backend
PYTHON_API_URL=http://localhost:8000/detect
JWT_SECRET=your_secret_key

# Database
PGHOST=localhost
PGPORT=5432
PGDATABASE=cctv_db
```

---

## 🎉 KESIMPULAN

Flow Testing Model Live Camera adalah **complex real-time system** yang melibatkan:

1. **Browser API**: Camera access dan media stream
2. **Canvas Processing**: Frame capture dan image conversion
3. **HTTP Communication**: Multi-layer API calls
4. **AI Processing**: YOLO object detection
5. **Real-time Visualization**: Bounding box overlay
6. **Data Persistence**: Database logging untuk analytics

System ini mendemonstrasikan **full-stack integration** dari browser camera hingga AI inference dengan **user-friendly interface** dan **real-time feedback**.
