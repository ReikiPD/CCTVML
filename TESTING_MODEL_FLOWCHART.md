# 🔄 FLOWCHART TESTING MODEL - CCTV SYSTEM

## 📋 Overview
Flowchart detail untuk proses testing model AI pada halaman testing, menampilkan alur data dari frontend React/Next.js hingga backend Node.js dan Python AI service.

---

## 🎯 MAIN FLOW DIAGRAM

```mermaid
graph TD
    A[👤 User Opens Testing Page] --> B{🔐 Check Authentication}
    B -->|No Token| C[🚫 Redirect to Login]
    B -->|Valid Token| D[✅ Load Testing Page]
    
    D --> E[⚙️ Initialize Components]
    E --> F[📱 User Clicks 'Start Camera']
    F --> G{📹 Request Camera Access}
    
    G -->|Permission Denied| H[❌ Show Error Message]
    G -->|Permission Granted| I[🎥 Start Video Stream]
    
    I --> J[⏱️ Start Interval Timer 700ms]
    J --> K[📸 Capture Frame Process]
    
    K --> L[🖼️ Convert Video to Canvas]
    L --> M[💾 Canvas to Blob JPEG]
    M --> N[📦 Create FormData]
    N --> O[🚀 Send API Request]
    
    O --> P{🌐 Backend Response}
    P -->|Success| Q[🎯 Process Detections]
    P -->|Error| R[⚠️ Log Error & Continue]
    
    Q --> S[🎨 Draw Bounding Boxes]
    S --> T[🔄 Update UI State]
    T --> U[⏱️ Wait for Next Interval]
    U --> K
    
    R --> U
    
    V[🛑 User Clicks 'Stop Camera'] --> W[⏹️ Clear Interval]
    W --> X[📹 Stop Video Tracks]
    X --> Y[🧹 Cleanup Resources]
```

---

## 🔍 DETAILED STEP-BY-STEP FLOW

### 📱 **PHASE 1: FRONTEND INITIALIZATION**

```mermaid
sequenceDiagram
    participant User
    participant Browser
    participant React
    participant LocalStorage
    participant Router

    User->>Browser: Navigate to /testing
    Browser->>React: Load TestingPage Component
    React->>React: useEffect() Hook Triggered
    React->>LocalStorage: getItem("token")
    
    alt Token Exists
        LocalStorage-->>React: Return JWT Token
        React->>LocalStorage: getItem("aiModel")
        React->>LocalStorage: getItem("confidence")
        React->>React: setState() with config
    else No Token
        React->>Router: router.push("/login")
        Router-->>Browser: Redirect to Login Page
    end
```

#### 🔧 **Code Flow:**
```typescript
// 1. Component Mount
useEffect(() => {
    if (typeof window !== "undefined") {
        const savedToken = localStorage.getItem("token");
        if (!savedToken) {
            router.push("/login");  // ❌ Redirect if no auth
            return;
        }
        setToken(savedToken);  // ✅ Set auth token
        setModel(localStorage.getItem("aiModel") || "yolov8n");
        setConfidence(parseFloat(localStorage.getItem("confidence") || "0.5"));
    }
}, [router]);
```

---

### 📹 **PHASE 2: CAMERA INITIALIZATION**

```mermaid
graph LR
    A[👤 User Clicks 'Start Camera'] --> B[📱 navigator.mediaDevices.getUserMedia]
    B --> C{🔐 Camera Permission}
    
    C -->|✅ Granted| D[🎥 Get MediaStream]
    C -->|❌ Denied| E[⚠️ Set Error State]
    
    D --> F[🎯 Set videoRef.srcObject]
    F --> G[✅ setStreaming(true)]
    G --> H[⏱️ setInterval(captureFrameAndDetect, 700)]
    
    E --> I[📱 Display Error Message]
```

#### 🔧 **Code Flow:**
```typescript
const startCamera = async () => {
    try {
        // 1. Request camera access
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        
        // 2. Attach stream to video element
        if (videoRef.current) {
            videoRef.current.srcObject = stream;
        }
        
        // 3. Update states
        setStreaming(true);
        setError("");
        
        // 4. Start auto-detection interval
        intervalRef.current = setInterval(captureFrameAndDetect, 700);
    } catch (err) {
        console.error("Camera error:", err);
        setError("Tidak bisa mengakses kamera");
    }
};
```

---

### 🖼️ **PHASE 3: FRAME CAPTURE & PROCESSING**

```mermaid
graph TD
    A[⏱️ Interval Timer Triggers] --> B{✅ Validation Check}
    B -->|Missing Elements| C[🚫 Return Early]
    B -->|All Valid| D[📏 Set Canvas Dimensions]
    
    D --> E[🎨 Draw Video Frame to Canvas]
    E --> F[🔄 canvas.toBlob() Conversion]
    F --> G[📦 Create FormData Object]
    
    G --> H[📎 Append file blob]
    H --> I[📎 Append model name]
    I --> J[📎 Append confidence threshold]
    J --> K[🚀 Prepare API Request]
```

#### 🔧 **Code Flow:**
```typescript
const captureFrameAndDetect = async () => {
    // 1. Validation
    if (!videoRef.current || !canvasRef.current || !token) return;

    // 2. Setup canvas
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // 3. Capture frame
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // 4. Convert to blob and process
    canvas.toBlob(async (blob) => {
        if (!blob) return;
        
        // 5. Prepare form data
        const form = new FormData();
        form.append("file", blob, "frame.jpg");
        form.append("model", model);
        form.append("confidence", confidence.toString());
        
        // 6. Continue to API call...
    }, "image/jpeg");
};
```

---

### 🌐 **PHASE 4: API COMMUNICATION**

```mermaid
sequenceDiagram
    participant Frontend
    participant Express_Server
    participant Upload_Middleware
    participant Detect_Controller
    participant Python_Service
    participant YOLO_Model

    Frontend->>Express_Server: POST /api/detect<br/>FormData + JWT Token
    Express_Server->>Upload_Middleware: Process multipart/form-data
    Upload_Middleware->>Upload_Middleware: Save file to /uploads/
    Upload_Middleware->>Detect_Controller: Call detect() function
    
    Detect_Controller->>Detect_Controller: Extract file path & params
    Detect_Controller->>Python_Service: POST /detect<br/>to localhost:8000
    
    Python_Service->>YOLO_Model: Load model if needed
    YOLO_Model->>YOLO_Model: Process image detection
    YOLO_Model-->>Python_Service: Return detections array
    
    Python_Service-->>Detect_Controller: JSON response with results
    Detect_Controller->>Detect_Controller: Save to PostgreSQL
    Detect_Controller-->>Express_Server: Return processed results
    Express_Server-->>Frontend: JSON response with detections
```

#### 🔧 **API Request Code:**
```typescript
// Frontend API Call
const res = await fetch("http://localhost:5000/api/detect", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,  // FormData with image + params
});

const data = await res.json();
const dets: Detection[] = data.detections || [];
setDetections(dets);
```

---

### 🎯 **PHASE 5: BACKEND PROCESSING DETAIL**

```mermaid
graph TD
    A[🚀 Express Receives Request] --> B[🔐 JWT Authentication]
    B -->|Invalid| C[❌ Return 401 Unauthorized]
    B -->|Valid| D[📁 Multer File Upload]
    
    D --> E[💾 Save to /uploads/ folder]
    E --> F[📋 Extract request parameters]
    F --> G[🔧 Prepare Python API call]
    
    G --> H[🐍 POST to Python Service]
    H --> I{🤖 Python AI Response}
    
    I -->|Success| J[📊 Process detection results]
    I -->|Error| K[⚠️ Handle Python error]
    
    J --> L[💽 Save to PostgreSQL]
    L --> M[📤 Return JSON response]
    
    K --> N[📤 Return error response]
```

#### 🔧 **Backend Code Flow:**
```javascript
// detectController.js - Main detection function
const detect = async (req, res) => {
    try {
        // 1. Get uploaded file path
        const imagePath = req.file.path;
        const { model = 'yolov8n', confidence = 0.5 } = req.body;

        // 2. Call Python AI service
        const pythonResponse = await axios.post('http://localhost:8000/detect', {
            image_path: imagePath,
            model: model,
            confidence: parseFloat(confidence)
        });

        // 3. Process and save results
        const detections = pythonResponse.data.detections || [];
        
        // 4. Save to database
        await pool.query(
            'INSERT INTO detections (user_id, image_path, detections, model_used) VALUES ($1, $2, $3, $4)',
            [req.user.user_id, imagePath, JSON.stringify(detections), model]
        );

        // 5. Return response
        res.json({
            success: true,
            detections: detections,
            total_detected: detections.length
        });
    } catch (error) {
        console.error('Detection error:', error);
        res.status(500).json({ error: 'Detection failed' });
    }
};
```

---

### 🤖 **PHASE 6: PYTHON AI SERVICE**

```mermaid
graph TD
    A[🐍 FastAPI Receives Request] --> B[📁 Load Image File]
    B --> C{🧠 Model in Cache?}
    
    C -->|Yes| D[✅ Use Cached Model]
    C -->|No| E[📥 Load YOLO Model]
    
    E --> F[💾 Cache Model Instance]
    F --> D
    
    D --> G[🔍 Run Inference]
    G --> H[📊 Process Results]
    H --> I[🎯 Filter by Confidence]
    I --> J[📐 Convert Coordinates]
    J --> K[📤 Return JSON Response]
```

#### 🔧 **Python AI Code:**
```python
# recog.py - ObjectDetector class
class ObjectDetector:
    def __init__(self):
        self.models = {}  # Model cache
    
    def detect_from_image(self, image_path, model_name='yolov8n', confidence=0.5):
        # 1. Load model if not cached
        if model_name not in self.models:
            self.models[model_name] = YOLO(f"{model_name}.pt")
        
        model = self.models[model_name]
        
        # 2. Run detection
        results = model(image_path, conf=confidence)
        
        # 3. Process results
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

---

### 🎨 **PHASE 7: FRONTEND VISUALIZATION**

```mermaid
graph TD
    A[📨 Receive API Response] --> B[📊 Update detections state]
    B --> C[🎨 Clear Canvas]
    C --> D[🖼️ Redraw Video Frame]
    
    D --> E[📊 Draw Detection Counter]
    E --> F[🔄 Loop Through Detections]
    
    F --> G[📐 Calculate Box Coordinates]
    G --> H[🟢 Draw Bounding Rectangle]
    H --> I[🏷️ Draw Label Background]
    I --> J[✏️ Draw Label Text]
    J --> K{🔄 More Detections?}
    
    K -->|Yes| F
    K -->|No| L[✅ Visualization Complete]
    L --> M[⏱️ Wait for Next Interval]
```

#### 🔧 **Visualization Code:**
```typescript
// Draw detection results on canvas
ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

// Counter
ctx.fillStyle = "yellow";
ctx.font = "16px Arial";
ctx.fillText(`👥 People detected: ${dets.length}`, 10, 20);

// Bounding boxes
dets.forEach((det) => {
    const [x1, y1, x2, y2] = det.box;
    const w = x2 - x1;
    const h = y2 - y1;

    // Draw rectangle
    ctx.strokeStyle = "lime";
    ctx.lineWidth = 2;
    ctx.strokeRect(x1, y1, w, h);

    // Draw label
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(x1, y1 - 20, 150, 20);
    
    ctx.fillStyle = "lime";
    ctx.font = "14px Arial";
    ctx.fillText(
        `${det.label} ${Math.round(det.confidence * 100)}%`,
        x1 + 4, y1 - 5
    );
});
```

---

## ⚡ **PERFORMANCE & TIMING**

```mermaid
gantt
    title Testing Model Performance Timeline
    dateFormat  X
    axisFormat %s
    
    section Frontend
    Camera Access       :done, cam, 0, 1s
    First Frame Capture :done, frame1, 1s, 1.7s
    API Request         :done, api1, 1.7s, 2.2s
    Visualization       :done, viz1, 2.2s, 2.4s
    
    section Continuous Loop
    Frame Capture 2     :done, frame2, 2.4s, 3.1s
    API Request 2       :done, api2, 3.1s, 3.6s
    Visualization 2     :done, viz2, 3.6s, 3.8s
    
    section Backend
    Image Processing    :done, proc1, 1.7s, 2.0s
    AI Inference        :done, ai1, 2.0s, 2.1s
    Database Save       :done, db1, 2.1s, 2.2s
```

## 🔄 **ERROR HANDLING FLOW**

```mermaid
graph TD
    A[❌ Error Occurs] --> B{🔍 Error Type}
    
    B -->|Camera Access| C[📱 Show Permission Error]
    B -->|API Network| D[🌐 Log & Continue Loop]
    B -->|Backend Error| E[⚠️ Return Error Response]
    B -->|Python Service| F[🐍 Handle AI Error]
    
    C --> G[👤 User Can Retry]
    D --> H[🔄 Next Interval Continues]
    E --> I[📱 Frontend Error Handling]
    F --> J[📤 Return Fallback Response]
    
    G --> K[✅ Resume Normal Flow]
    H --> K
    I --> K
    J --> K
```

---

## 📊 **DATA FLOW SUMMARY**

| **Stage** | **Component** | **Data Format** | **Processing Time** |
|-----------|---------------|-----------------|-------------------|
| 1. Camera | Frontend React | MediaStream | ~100ms |
| 2. Capture | Canvas API | ImageData → Blob | ~50ms |
| 3. Upload | Express + Multer | FormData → File | ~100ms |
| 4. Detection | Python FastAPI | JPEG → JSON | ~200ms |
| 5. Storage | PostgreSQL | JSON → Database | ~20ms |
| 6. Response | Express API | JSON Response | ~10ms |
| 7. Visualization | Canvas Rendering | JSON → Graphics | ~30ms |

**Total Round Trip: ~510ms**  
**Detection Frequency: Every 700ms**  
**Overlap Buffer: 190ms safety margin**

---

## 🔧 **CONFIGURATION FLOW**

```mermaid
graph LR
    A[⚙️ User Settings] --> B[💾 localStorage]
    B --> C[📱 Frontend State]
    C --> D[📦 API Request Params]
    D --> E[🤖 AI Model Selection]
    E --> F[🎯 Detection Results]
    F --> G[📊 UI Updates]
```

**Configuration Parameters:**
- **Model**: `yolov8n`, `yolov8s`, `yolov8x`, `yolov10s`
- **Confidence**: `0.1` to `0.9` (threshold for detections)
- **Interval**: `700ms` (fixed, optimized for performance)
- **Format**: `JPEG` (balance of quality and speed)

---

## 🎯 **SUCCESS METRICS**

- **Detection Accuracy**: Depends on YOLO model and confidence threshold
- **Real-time Performance**: ~1.4 FPS (700ms intervals)
- **User Experience**: Smooth video with overlay detection boxes
- **System Load**: Balanced between accuracy and performance
- **Error Recovery**: Graceful handling of camera/network issues

---

*Flowchart ini menggambarkan alur lengkap dari inisialisasi hingga visualisasi hasil deteksi dalam sistem CCTV testing page.*
