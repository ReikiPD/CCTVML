# ========== FASTAPI WEB SERVER FOR OBJECT DETECTION ==========
# REST API server menggunakan FastAPI untuk melayani requests deteksi objek dari Node.js backend
# Menyediakan endpoints untuk image detection, stream detection, dan video processing

# Import sistem operasi dan file handling utilities
import os
import shutil
import tempfile
import time
import sys
from pathlib import Path
from typing import Optional

import asyncio
from fastapi.responses import StreamingResponse


# Import FastAPI framework dan components untuk REST API
from fastapi import FastAPI, UploadFile, File, HTTPException, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse

# Import OpenCV untuk computer vision operations
import cv2
# Import Pydantic untuk data validation dan serialization
from pydantic import BaseModel

# Import custom modules untuk detection, alerts, dan recording
from recog import detector  # Import global detector instance dari recog.py
from alert_service import send_alert
from recording_service import recording_service
from multi_feature_recognition import multi_feature_recognizer  # Import multi-feature recognition

# ========== PYDANTIC MODELS FOR REQUEST VALIDATION ==========
# Model untuk validasi AI settings request dari frontend
class AISettings(BaseModel):
    model: str                           # Nama model YOLO (yolov8n, yolov8s, yolov8x)
    confidence: float                    # Confidence threshold (0.0-1.0)
    streamUrl: Optional[str] = None      # URL stream RTSP/HTTP (optional)

# ========== FASTAPI APPLICATION INITIALIZATION ==========
# Membuat instance FastAPI application dengan metadata
app = FastAPI(title="YOLO Detection API", version="1.0")

# ========== CORS MIDDLEWARE CONFIGURATION ==========
# Enable Cross-Origin Resource Sharing untuk akses dari frontend (different domain/port)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],         # Allow semua origins (development only - di production harus specific)
    allow_credentials=True,      # Allow cookies dan authentication headers
    allow_methods=["*"],         # Allow semua HTTP methods (GET, POST, PUT, DELETE, etc)
    allow_headers=["*"],         # Allow semua request headers
)

# ========== AI SETTINGS UPDATE ENDPOINT ==========
@app.post("/settings/ai")
async def update_ai_settings(settings: AISettings):
    """
    Update AI model settings dari frontend.
    
    Endpoint ini memungkinkan frontend mengubah model YOLO yang digunakan
    untuk detection tanpa restart server Python.
    
    Args:
        settings (AISettings): Object berisi model name, confidence, dan stream URL
        
    Returns:
        dict: Status response dengan success message
        
    Raises:
        HTTPException: Jika terjadi error saat set model
    """
    try:
        # ========== UPDATE DETECTOR MODEL ==========
        # Set model YOLO yang baru di global detector instance
        detector.set_model(settings.model)
        # Return success response ke frontend
        return {"status": "success", "message": "AI settings updated"}
    except Exception as e:
        # ========== HANDLE MODEL UPDATE ERROR ==========
        # Raise HTTP 500 error jika gagal update model
        raise HTTPException(status_code=500, detail=str(e))

# ========== IMAGE DETECTION ENDPOINT ==========
@app.post("/detect/")
async def detect_image(
    file: UploadFile = File(...),                    # File upload dari frontend
    confidence: float = Query(0.5, ge=0.0, le=1.0)  # Confidence threshold dengan validation
):
    """
    Detect objects in uploaded image file.
    
    Endpoint utama untuk menerima image upload dari Node.js backend
    dan menjalankan YOLO object detection.
    
    Args:
        file (UploadFile): Image file yang diupload (jpg, png, etc)
        confidence (float): Minimum confidence threshold (0.0-1.0)
        
    Returns:
        JSONResponse: Object berisi array detections dengan bounding boxes
        
    Process:
        1. Save uploaded file ke temporary directory
        2. Run YOLO detection pada file
        3. Return detection results dalam format JSON
        4. Cleanup temporary file
    """
    # ========== CREATE TEMPORARY DIRECTORY ==========
    # Buat temporary directory untuk menyimpan uploaded file
    tmp_dir = Path(tempfile.mkdtemp())
    # Create temporary file path dengan original filename
    tmp_path = tmp_dir / file.filename
    
    try:
        # ========== SAVE UPLOADED FILE ==========
        # Buka file untuk writing dalam binary mode
        with tmp_path.open("wb") as f:
            # Copy file content dari upload stream ke temporary file
            shutil.copyfileobj(file.file, f)
        
        # ========== RUN OBJECT DETECTION ==========
        # Jalankan YOLO detection pada temporary file dengan confidence threshold
        detections = detector.detect_from_image(str(tmp_path), confidence)
        
        # ========== RETURN DETECTION RESULTS ==========
        # Return detection results dalam format JSON ke Node.js backend
        return JSONResponse(content={"detections": detections})
    finally:
        # ========== CLEANUP TEMPORARY FILES ==========
        # Hapus temporary file untuk menghemat disk space (selalu execute)
        tmp_path.unlink(missing_ok=True)
        # Hapus temporary directory
        tmp_dir.rmdir()

# ========== VIDEO STREAM DETECTION ENDPOINT ==========
@app.get("/detect_stream/")
async def detect_stream(
    url: str = Query(..., description="RTSP stream URL"),           # RTSP/HTTP stream URL (required)
    confidence: float = Query(0.5, ge=0.0, le=1.0),               # Confidence threshold
    alert_threshold: int = Query(1, gt=0),                         # Minimum person count untuk trigger alert
    camera_id: str = Query(None)                                   # Camera identifier (optional)
):
    """
    Detect objects in video stream (RTSP/HTTP).
    
    Endpoint untuk detection real-time dari video stream seperti IP camera.
    Membaca 1 frame dari stream, detect objects, dan return results.
    
    Args:
        url (str): URL stream RTSP atau HTTP
        confidence (float): Minimum confidence threshold
        alert_threshold (int): Minimum jumlah person untuk trigger alert
        camera_id (str): Identifier camera untuk logging (optional)
        
    Returns:
        dict: Detection results dan person count
        
    Raises:
        HTTPException: Jika stream tidak bisa dibuka atau dibaca
    """
    try:
        # ========== LOG STREAM ACCESS ==========
        # Log stream URL yang akan diakses untuk debugging
        print(f"Opening stream URL: {url}")
        
        # ========== OPEN VIDEO STREAM ==========
        # Buka video stream menggunakan OpenCV VideoCapture
        cap = cv2.VideoCapture(url)
        
        # ========== HANDLE STREAM CONNECTION FAILURE ==========
        # Jika stream tidak bisa dibuka, coba dengan custom headers untuk MJPEG
        if not cap.isOpened():
            # Try alternative method untuk MJPEG streams dengan custom User-Agent
            import urllib.request
            opener = urllib.request.build_opener()
            opener.addheaders = [('User-Agent', 'Mozilla/5.0')]  # Mimic browser request
            urllib.request.install_opener(opener)
            cap = cv2.VideoCapture(url)
            
            # Jika masih gagal, raise HTTP error
            if not cap.isOpened():
                raise HTTPException(status_code=400, detail="Could not open stream")

        # ========== READ FRAME FROM STREAM ==========
        # Baca 1 frame dari video stream
        ret, frame = cap.read()
        # Jika gagal baca frame, raise error
        if not ret:
            raise HTTPException(status_code=400, detail="Could not read frame")

        # ========== RUN DETECTION ON FRAME ==========
        # Jalankan YOLO detection pada frame dengan filter person class only
        detections = detector.detect_from_image_array(frame, confidence, classes=["person"])
        
        # ========== COUNT DETECTED PERSONS ==========
        # Hitung jumlah person yang terdeteksi untuk alert logic
        person_count = len(detections)

        # ========== PROCESS ALERT LOGIC ==========
        # Jika jumlah person >= threshold, trigger alert system
        if person_count >= alert_threshold:
            await send_alert(person_count, camera_id)

        # Return results
        return {
            "detections": detections,
            "person_count": person_count
        }
    except Exception as e:
        print(f"Stream error: {str(e)}")
        raise HTTPException(500, detail=f"Error processing stream: {str(e)}")

@app.get("/detect_stream_continuous/")
async def detect_stream_continuous(
    url: str = Query(..., description="RTSP stream URL"),
    confidence: float = Query(0.5, ge=0.0, le=1.0),
    alert_threshold: int = Query(1, gt=0),
    camera_id: str = Query(None)
):
    """Detect objects in a video stream continuously and handle alerts/recording."""
    try:
        print(f"Opening stream URL: {url}")
        cap = cv2.VideoCapture(url)
        if not cap.isOpened():
            raise HTTPException(400, detail="Could not open stream URL. Please check if the URL is correct and accessible.")
        
        # Initialize variables for alert and recording
        recording_active = False
        
        # Read frames continuously
        while True: # This loop will run indefinitely, consider adding a mechanism to stop it.
            ret, frame = cap.read()
            if not ret or frame is None:
                # If stream ends or fails, break the loop
                print("Could not read frame from stream. Stream might have ended or is protected.")
                break 
            
            # Detect people in the frame
            detections = detector.detect_from_image_array(frame, confidence, classes=["person"])
            person_count = len(detections)
            
            # Check alert condition
            if person_count >= alert_threshold:
                # Send alert via alert service
                await send_alert(person_count, camera_id)
                
                # Start recording if not already recording
                if not recording_active:
                    try:
                        await recording_service.start_recording(url)
                        recording_active = True
                        print(f"Started recording for {camera_id} (URL: {url})")
                    except Exception as record_e:
                        print(f"Error starting recording: {record_e}")
            
            elif recording_active and person_count < alert_threshold:
                # Stop recording when person count drops below threshold
                try:
                    await recording_service.stop_recording(url)
                    recording_active = False
                    print(f"Stopped recording for {camera_id} (URL: {url})")
                except Exception as record_e:
                    print(f"Error stopping recording: {record_e}")
            
            # Write frame to recording if active
            if recording_active:
                # The recording service needs to be able to write frames to the correct recording.
                # This implies the recording service holds the VideoWriter object.
                # Use the imported recording_service directly
                recording_service.write_frame(url, frame)

    except Exception as e:
        print(f"Stream error: {str(e)}")
        raise HTTPException(500, detail=f"Error processing stream: {str(e)}")

@app.post("/detect_video/")
async def detect_video(
    file: UploadFile = File(...),
    classes: str = Query(None, description="Classes to detect, comma separated")
):
    """
    Upload video, deteksi setiap frame, gambar bounding box + label,
    kembalikan video hasil dalam format MP4.
    """
    # Parse classes if provided
    class_list = None
    if classes:
        class_list = [c.strip() for c in classes.split(",")]
    
    # Simpan sementara
    tmp_dir = Path(tempfile.mkdtemp())
    in_path = tmp_dir / file.filename
    out_path = tmp_dir / "output.mp4"  # Always use .mp4 extension
    with in_path.open("wb") as f:
        shutil.copyfileobj(file.file, f)

    cap = cv2.VideoCapture(str(in_path))
    if not cap.isOpened():
        raise HTTPException(400, "Could not open uploaded video")

    # Persiapkan writer: fps, ukuran dengan codec yang web-compatible
    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    
    # Try different codecs, starting with the most compatible ones.
    # 'mp4v' is generally available, 'avc1' (H.264) is best for web but needs the library.
    codecs_to_try = ['mp4v', 'avc1', 'H264']
    writer = None
    for codec in codecs_to_try:
        fourcc = cv2.VideoWriter_fourcc(*codec)
        writer = cv2.VideoWriter(str(out_path), fourcc, fps, (width, height))
        if writer.isOpened():
            print(f"Using codec: {codec}")
            break
    if not writer or not writer.isOpened():
        raise HTTPException(500, "Could not initialize VideoWriter. Check OpenCV/FFMPEG installation.")

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            # Deteksi dan gambar box
            detections = detector.detect_from_image_array(frame, classes=class_list)
            for d in detections:
                x1, y1, x2, y2 = map(int, d["box"])
                cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 0, 255), 2)
                text = f"{d['label']} {int(d['confidence']*100)}%"
                cv2.putText(frame, text, (x1, y1 - 10),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0,0,255), 2)

            writer.write(frame)
    finally:
        cap.release()
        writer.release()

    # Kembalikan file MP4
    return FileResponse(
        path=str(out_path),
        media_type="video/mp4",
        filename=out_path.name
    )

# ========== MULTI-FEATURE RECOGNITION ENDPOINTS ==========

@app.post("/detect_with_recognition/")
async def detect_with_recognition(
    file: UploadFile = File(...),
    confidence: float = Query(0.5, ge=0.0, le=1.0)
):
    """
    Detect persons in uploaded image dengan multi-feature recognition.
    
    Returns enhanced detection results dengan person identification.
    """
    tmp_dir = Path(tempfile.mkdtemp())
    tmp_path = tmp_dir / file.filename
    
    try:
        # Save uploaded file
        with tmp_path.open("wb") as f:
            shutil.copyfileobj(file.file, f)
        
        # Read image
        frame = cv2.imread(str(tmp_path))
        if frame is None:
            raise HTTPException(400, "Could not read image file")
        
        # Run detection
        detections = detector.detect_from_image_array(frame, confidence, classes=["person"])
        
        # Process each detection dengan recognition
        enhanced_detections = []
        current_time = time.time()
        
        for detection in detections:
            enhanced_detection = multi_feature_recognizer.process_detection(frame, detection, current_time)
            if enhanced_detection:
                enhanced_detections.append(enhanced_detection)
        
        # Cleanup inactive persons
        inactive_persons = multi_feature_recognizer.cleanup_inactive_persons(current_time)
        
        # Get recognition stats
        stats = multi_feature_recognizer.get_recognition_stats()
        
        return JSONResponse(content={
            "detections": enhanced_detections,
            "recognition_stats": stats,
            "inactive_persons": inactive_persons
        })
        
    finally:
        tmp_path.unlink(missing_ok=True)
        tmp_dir.rmdir()

@app.get("/recognition_stats/")
async def get_recognition_stats():
    """Get current recognition system statistics."""
    stats = multi_feature_recognizer.get_recognition_stats()
    active_persons = multi_feature_recognizer.get_active_persons()
    
    return {
        "stats": stats,
        "active_persons": active_persons
    }

@app.post("/recognition_reset/")
async def reset_recognition():
    """Reset all recognition data."""
    multi_feature_recognizer.reset_all_data()
    return {"status": "success", "message": "Recognition data reset"}

@app.post("/recognition_settings/")
async def update_recognition_settings(
    similarity_threshold: float = Body(0.70, ge=0.0, le=1.0),
    alarm_enabled: bool = Body(True)
):
    """Update recognition system settings."""
    multi_feature_recognizer.similarity_threshold = similarity_threshold
    multi_feature_recognizer.alarm_enabled = alarm_enabled
    
    return {
        "status": "success", 
        "message": "Recognition settings updated",
        "settings": {
            "similarity_threshold": similarity_threshold,
            "alarm_enabled": alarm_enabled
        }
    }
    

def mjpeg_generator(
    url: str,
    confidence: float,
    similarity_threshold: float,
    alarm: bool
):
    cap = cv2.VideoCapture(url)
    if not cap.isOpened():
        raise HTTPException(status_code=400, detail="Could not open stream URL")

    # update recognizer settings
    multi_feature_recognizer.similarity_threshold = similarity_threshold
    multi_feature_recognizer.alarm_enabled = alarm

    boundary = "--frame"
    while True:
        ret, frame = cap.read()
        if not ret:
            break

        # 1) standard person detection
        dets = detector.detect_from_image_array(frame, confidence, classes=["person"])

        # 2) multi-feature recognition processing
        now = time.time()
        enhanced = []
        for d in dets:
            info = multi_feature_recognizer.process_detection(frame, d, now)
            if info:
                enhanced.append(info)

        # 3) cleanup inactive persons (optional)
        multi_feature_recognizer.cleanup_inactive_persons(now)

        # 4) draw overlays
        for info in enhanced:
            x1, y1, x2, y2 = map(int, info["box"])
            col = (0,255,0) if not info["is_new_person"] else (0,0,255)
            cv2.rectangle(frame, (x1,y1),(x2,y2), col, 2)
            label = f"ID{info['person_id']} {int(info['similarity_score']*100)}%"
            cv2.putText(frame, label, (x1, y1-10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, col, 2)

        # encode frame to JPEG
        ret2, jpg = cv2.imencode('.jpg', frame)
        if not ret2:
            continue

        yield (
            boundary + "\r\n"
            "Content-Type: image/jpeg\r\n\r\n"
        ).encode() + jpg.tobytes() + b"\r\n"

    cap.release()


@app.get("/detect_mjpeg/")
def detect_mjpeg_stream(
    url: str = Query(..., description="MJPEG/RTSP stream URL"),
    confidence: float = Query(0.5, ge=0.0, le=1.0),
    similarity_threshold: float = Query(0.7, ge=0.0, le=1.0),
    alarm: bool = Query(True, description="Enable audio alert")
):
    """
    MJPEG streaming with YOLO + multi-feature recognition overlay.
    Use <img src="/detect_mjpeg/?url=..." /> on client.
    """
    generator = mjpeg_generator(url, confidence, similarity_threshold, alarm)
    return StreamingResponse(
        generator,
        media_type="multipart/x-mixed-replace; boundary=frame"
    )

# ========== SERVER STARTUP ==========
if __name__ == "__main__":
    import uvicorn
    print("🚀 Starting Python Recognition API Server...")
    print("📡 Server will be available at: http://127.0.0.1:8000")
    print("📚 API Documentation at: http://127.0.0.1:8000/docs")
    uvicorn.run(app, host="127.0.0.1", port=8000, reload=False)
