# 📦 DOKUMENTASI PACKAGE.JSON DEPENDENCIES

## 🎯 BACKEND PACKAGE.JSON

### **Production Dependencies**

#### **🌐 Web Server & API**

```javascript
"express": "^5.1.0"
```

- **Fungsi**: Framework web server Node.js untuk membuat REST API
- **Korelasi**: Entry point di `index.js`, digunakan untuk routing dan middleware
- **Penggunaan**: Membuat server HTTP, handle request/response, middleware CORS

#### **🔗 HTTP Client**

```javascript
"axios": "^1.10.0"
```

- **Fungsi**: HTTP client untuk komunikasi dengan Python API service
- **Korelasi**: Digunakan di `detectController.js` untuk kirim file ke FastAPI
- **Penggunaan**: POST request dengan FormData ke endpoint Python detection

#### **📁 File Upload**

```javascript
"multer": "^2.0.2",
"form-data": "^4.0.4"
```

- **Fungsi**:
  - `multer`: Middleware Express untuk handle multipart/form-data upload
  - `form-data`: Library untuk create FormData object
- **Korelasi**: `uploadMiddleware.js` konfigurasi multer, `detectController.js` buat FormData
- **Penggunaan**: Upload gambar/video dari frontend → temporary storage → Python API

#### **🔐 Authentication & Security**

```javascript
"bcryptjs": "^3.0.2",
"jsonwebtoken": "^9.0.2"
```

- **Fungsi**:
  - `bcryptjs`: Hash dan verify password user
  - `jsonwebtoken`: Generate dan verify JWT token
- **Korelasi**: `detectController.js` register/login functions, `uploadMiddleware.js` auth
- **Penggunaan**: Password hashing saat register, JWT generation saat login, token verification

#### **🗄️ Database**

```javascript
"pg": "^8.16.3"
```

- **Fungsi**: PostgreSQL client dengan connection pooling
- **Korelasi**: `db.js` setup connection pool, semua controller query database
- **Penggunaan**: CRUD operations untuk users, detections, logs, subscriptions

#### **🌍 CORS & Environment**

```javascript
"cors": "^2.8.5",
"dotenv": "^17.2.0"
```

- **Fungsi**:
  - `cors`: Enable Cross-Origin Resource Sharing
  - `dotenv`: Load environment variables dari .env file
- **Korelasi**: `index.js` enable CORS middleware, semua file load environment variables
- **Penggunaan**: Allow frontend access API, secure configuration management

#### **📱 Push Notifications**

```javascript
"web-push": "^3.6.7"
```

- **Fungsi**: Send push notifications ke browser
- **Korelasi**: `detectController.js` subscription management, `alert_service.py` trigger
- **Penggunaan**: Real-time alerts ketika person detected

### **Development Dependencies**

```javascript
"nodemon": "^3.1.10"
```

- **Fungsi**: Auto-restart server saat file berubah
- **Korelasi**: Package script `"server": "nodemon index.js"`
- **Penggunaan**: Development workflow dengan hot reload

---

## 🎨 FRONTEND PACKAGE.JSON

### **Production Dependencies**

#### **⚛️ React Framework**

```javascript
"next": "15.4.4",
"react": "19.1.0",
"react-dom": "19.1.0"
```

- **Fungsi**:
  - `next`: React framework dengan SSR, routing, optimization
  - `react`: Core library untuk building UI components
  - `react-dom`: Render React components ke DOM
- **Korelasi**: `layout.tsx` root component, semua page components
- **Penggunaan**: File-based routing, server-side rendering, component architecture

#### **🌐 API Communication**

```javascript
"axios": "^1.11.0"
```

- **Fungsi**: HTTP client untuk komunikasi dengan backend API
- **Korelasi**: Semua page components yang fetch data dari backend
- **Penggunaan**: Login, upload files, fetch statistics, real-time detection

#### **🍪 State Management**

```javascript
"js-cookie": "^3.0.5"
```

- **Fungsi**: Manage cookies di browser untuk JWT token storage
- **Korelasi**: Authentication logic di login components
- **Penggunaan**: Store JWT token, auto-login, session management

#### **📊 Data Visualization**

```javascript
"recharts": "^3.1.0"
```

- **Fungsi**: Chart library untuk visualisasi data statistics
- **Korelasi**: Dashboard page, statistics page untuk show detection trends
- **Penggunaan**: Bar charts, line charts, pie charts untuk detection data

#### **🔔 User Feedback**

```javascript
"react-toastify": "^11.0.5"
```

- **Fungsi**: Toast notification library untuk user feedback
- **Korelasi**: Success/error messages di semua user interactions
- **Penggunaan**: Login success, upload status, error notifications

### **Development Dependencies**

#### **🎨 Styling**

```javascript
"tailwindcss": "^4",
"@tailwindcss/postcss": "^4"
```

- **Fungsi**: Utility-first CSS framework untuk responsive design
- **Korelasi**: Semua component styling, responsive layout
- **Penggunaan**: Component styling, responsive grid, utilities

#### **📝 TypeScript**

```javascript
"typescript": "^5",
"@types/node": "^20",
"@types/react": "^19",
"@types/react-dom": "^19"
```

- **Fungsi**: Type checking dan better developer experience
- **Korelasi**: Semua .tsx files dengan type definitions
- **Penggunaan**: Component props typing, API response types, error prevention

#### **🔍 Code Quality**

```javascript
"eslint": "^9",
"eslint-config-next": "15.4.4"
```

- **Fungsi**: Code linting untuk maintain code quality standards
- **Korelasi**: Package script `"lint": "next lint"`
- **Penggunaan**: Code style enforcement, error detection, best practices

---

## 🐍 PYTHON REQUIREMENTS.TXT

### **🤖 AI & Computer Vision**

```python
ultralytics>=8.0.0
```

- **Fungsi**: YOLO model implementation untuk object detection
- **Korelasi**: `recog.py` ObjectDetector class, multiple model support
- **Penggunaan**: Load YOLO models, run inference, bounding box detection

```python
opencv-python>=4.8.0
```

- **Fungsi**: Computer vision library untuk image/video processing
- **Korelasi**: `recog_api.py` video stream handling, frame processing
- **Penggunaan**: Read video streams, image processing, frame manipulation

### **🌐 Web Framework**

```python
fastapi>=0.100.0
```

- **Fungsi**: Modern web framework untuk building APIs
- **Korelasi**: `recog_api.py` main application, endpoint definitions
- **Penggunaan**: REST API endpoints, request validation, async operations

```python
uvicorn>=0.23.0
```

- **Fungsi**: ASGI server untuk running FastAPI applications
- **Korelasi**: Development dan production server untuk Python API
- **Penggunaan**: Serve FastAPI app, handle HTTP requests, async support

### **📝 Data Validation**

```python
pydantic>=2.0.0
```

- **Fungsi**: Data validation dan serialization menggunakan Python type hints
- **Korelasi**: `recog_api.py` AISettings model, request/response validation
- **Penggunaan**: Validate API requests, serialize responses, type safety

### **📁 File Handling**

```python
python-multipart>=0.0.6
```

- **Fungsi**: Handle multipart/form-data uploads di FastAPI
- **Korelasi**: `recog_api.py` file upload endpoints
- **Penggunaan**: Process uploaded images/videos dari backend

---

## 🔄 DEPENDENCY CORRELATION FLOW

### **File Upload Flow**

```
Frontend (axios) ──▶ Backend (multer) ──▶ Python (multipart) ──▶ YOLO (ultralytics)
    │                     │                      │                    │
    js-cookie            form-data             opencv-python         fastapi
    │                     │                      │                    │
    JWT token            FormData             VideoCapture         JSON response
```

### **Authentication Flow**

```
Frontend (js-cookie) ──▶ Backend (jsonwebtoken) ──▶ Database (pg)
    │                          │                        │
    Store JWT                bcryptjs                PostgreSQL
    │                          │                        │
    Auto-login              Password hash              User data
```

### **Visualization Flow**

```
Database (pg) ──▶ Backend (express) ──▶ Frontend (axios) ──▶ Charts (recharts)
    │                   │                    │                   │
    SQL queries        JSON API            HTTP client        Data viz
    │                   │                    │                   │
    Detection data     REST endpoints      Component state    Interactive charts
```

### **Development Flow**

```
TypeScript ──▶ ESLint ──▶ Next.js ──▶ TailwindCSS ──▶ Browser
    │            │          │           │              │
    Type check   Code lint   Build opt   CSS compile   Hot reload
    │            │          │           │              │
    Error prev   Quality    SSR/SSG     Utilities      Live update
```

---

## 📊 DEPENDENCY SIZE & PERFORMANCE

### **Backend Bundle Analysis**

- **Heavyweight**: `pg`, `bcryptjs` (crypto operations)
- **Lightweight**: `express`, `cors`, `dotenv`
- **Medium**: `axios`, `multer`, `jsonwebtoken`

### **Frontend Bundle Analysis**

- **Heavyweight**: `next`, `react`, `recharts`
- **Lightweight**: `js-cookie`, `react-toastify`
- **Medium**: `axios`, `tailwindcss`

### **Python Package Sizes**

- **Heavyweight**: `ultralytics` (YOLO models), `opencv-python`
- **Lightweight**: `fastapi`, `pydantic`
- **Medium**: `uvicorn`, `python-multipart`

---

## 🚀 OPTIMIZATION STRATEGIES

### **Backend Optimizations**

1. **Connection Pooling**: `pg` Pool untuk efficient database connections
2. **File Cleanup**: Auto-delete temporary uploads after processing
3. **JWT Expiration**: 1-day token untuk balance security/UX
4. **Error Handling**: Specific error codes untuk better debugging

### **Frontend Optimizations**

1. **Code Splitting**: Next.js automatic untuk smaller bundles
2. **Image Optimization**: Next.js Image component
3. **SSR/SSG**: Static generation untuk better performance
4. **Tree Shaking**: Unused code elimination

### **Python Optimizations**

1. **Model Caching**: Load YOLO models once, reuse instances
2. **Async Operations**: FastAPI async endpoints untuk concurrency
3. **Stream Buffering**: Efficient video frame processing
4. **Memory Management**: Proper cleanup setelah detection

Dokumentasi ini menjelaskan setiap dependency dan bagaimana mereka saling berkorelasi dalam ekosistem aplikasi CCTV Object Detection.
