# ========== OBJECT DETECTION MODULE USING YOLO ==========
# Module utama untuk melakukan object detection menggunakan YOLO (You Only Look Once)
# Mendukung multiple model YOLO dan detection dari image maupun video stream

# Import OpenCV untuk computer vision operations (membaca image/video)
import cv2
# Import YOLO class dari ultralytics untuk menjalankan YOLO models
from ultralytics import YOLO
# Import Path untuk handling file paths
from pathlib import Path

# ========== OBJECT DETECTOR CLASS ==========
# Class yang mengelola multiple YOLO models dan detection operations
class ObjectDetector:
    def __init__(self):
        # ========== INITIALIZE MODEL STORAGE ==========
        # Dictionary untuk menyimpan loaded YOLO models (cache untuk performance)
        self.models = {}
        # List model YOLO yang tersedia di direktori aplikasi
        self.available_models = ['yolov8n', 'yolov8s', 'yolov8x']
        # Model default yang akan digunakan saat startup
        self.current_model = 'yolov8n'
        # Load model default saat object initialization
        self.load_model(self.current_model)

    def load_model(self, model_name: str):
        # ========== CHECK MODEL CACHE ==========
        # Jika model belum di-load, load dari file .pt
        if model_name not in self.models:
            # Construct path ke model file berdasarkan nama model
            model_path = Path(__file__).parent / f"{model_name}.pt"
            
            # ========== VALIDATE MODEL FILE EXISTS ==========
            # Cek apakah file model .pt ada di direktori
            if model_path.exists():
                # Load YOLO model dari file .pt menggunakan ultralytics
                self.models[model_name] = YOLO(str(model_path))
            else:
                # Raise error jika file model tidak ditemukan
                raise FileNotFoundError(f"Model file {model_name}.pt not found")
        
        # ========== SET CURRENT MODEL ==========
        # Update current_model pointer ke model yang baru di-load
        self.current_model = model_name
        # Return instance model untuk immediate use
        return self.models[model_name]

    def set_model(self, model_name: str):
        """
        Switch to different YOLO model.
        
        Args:
            model_name (str): Nama model yang ingin digunakan
            
        Raises:
            ValueError: Jika model tidak tersedia dalam available_models
        """
        # ========== VALIDATE MODEL AVAILABILITY ==========
        # Cek apakah model yang diminta tersedia
        if model_name not in self.available_models:
            raise ValueError(f"Model {model_name} not supported. Available models: {self.available_models}")
        
        # ========== LOAD AND SWITCH MODEL ==========
        # Load model yang diminta (akan cache jika belum di-load)
        self.load_model(model_name)

    def detect_from_image(self, image_path: str, confidence: float = 0.5):
        """
        Run object detection on image file and return structured detection results.
        
        Args:
            image_path (str): Path ke file image yang akan dideteksi
            confidence (float): Minimum confidence threshold (0.0-1.0)
            
        Returns:
            list: Array of detection objects dengan format:
                [
                  {
                    "label": "person",          # Class name objek terdeteksi
                    "confidence": 0.95,         # Confidence score (0.0-1.0)
                    "box": [x1, y1, x2, y2]     # Bounding box coordinates
                  },
                  ...
                ]
        """
        # ========== GET CURRENT MODEL ==========
        # Ambil model YOLO yang sedang aktif dari cache
        model = self.models[self.current_model]
        
        # ========== RUN YOLO INFERENCE ==========
        # Jalankan detection pada image dengan confidence threshold
        results = model(image_path, conf=confidence)
        
        # ========== INITIALIZE DETECTION ARRAY ==========
        # Array untuk menyimpan detection results dalam format terstruktur
        detections = []

        # ========== PROCESS DETECTION RESULTS ==========
        # Loop setiap result 
        for r in results:
            # Loop setiap bounding box yang terdeteksi
            for box in r.boxes:
                # ========== EXTRACT BOX COORDINATES ==========
                # Ambil koordinat bounding box [x1, y1, x2, y2] dan convert ke list
                xyxy = box.xyxy[0].tolist()
                # ========== EXTRACT CONFIDENCE SCORE ==========
                # Ambil confidence score dan convert ke float
                conf = float(box.conf[0])
                # ========== EXTRACT CLASS INFO ==========
                # Ambil class index dan convert ke int
                cls = int(box.cls[0])
                # Ambil class name dari model.names dictionary
                label = model.names[cls]

                # ========== FILTER BY CONFIDENCE ==========
                # Hanya tambahkan detection yang confidence-nya >= threshold
                if conf >= confidence:
                    # ========== CREATE DETECTION OBJECT ==========
                    # Buat structured detection object untuk response
                    detections.append({
                        "label": label,                                    # Nama class objek
                        "confidence": round(conf, 2),                      # Confidence rounded 2 decimal
                        "box": [round(xyxy[0], 2), round(xyxy[1], 2),     # Bounding box coordinates
                               round(xyxy[2], 2), round(xyxy[3], 2)]       # rounded 2 decimal places
                    })

        # ========== RETURN DETECTION RESULTS ==========
        # Return array detection objects ke caller
        return detections

    def detect_from_image_array(self, frame, confidence: float = 0.5, classes=None):
        """
        Detect objects from frame array (numpy array) - untuk video stream processing.
        
        Args:
            frame: Frame image sebagai numpy array dari OpenCV
            confidence (float): Minimum confidence threshold
            classes: List of class names untuk filter detection (optional)
            
        Returns:
            list: Array detection objects dengan format sama seperti detect_from_image
        """
        # ========== GET CURRENT MODEL ==========
        # Ambil model YOLO yang sedang aktif
        model = self.models[self.current_model]
        
        # ========== HANDLE CLASSES PARAMETER ==========
        # Convert single string class ke list untuk consistency
        if isinstance(classes, str):
            classes = [classes]

        # ========== RUN YOLO INFERENCE ON FRAME ==========
        # Jalankan detection pada frame array dengan confidence threshold
        results = model(frame, conf=confidence)
        
        # ========== INITIALIZE DETECTION ARRAY ==========
        # Array untuk menyimpan filtered detection results
        detections = []

        # ========== PROCESS FRAME DETECTION RESULTS ==========
        # Loop setiap result dari YOLO inference
        for r in results:
            # Loop setiap detected bounding box
            for box in r.boxes:
                # ========== EXTRACT DETECTION DATA ==========
                # Ambil koordinat, confidence, dan class information
                xyxy = box.xyxy[0].tolist()
                conf = float(box.conf[0])
                cls = int(box.cls[0])
                label = model.names[cls]

                # ========== APPLY FILTERS ==========
                # Filter berdasarkan confidence dan class (jika specified)
                if conf >= confidence and (not classes or label in classes):
                    # ========== CREATE FILTERED DETECTION ==========
                    # Tambahkan detection yang lolos filter ke array
                    detections.append({
                        "label": label,
                        "confidence": round(conf, 2),
                        "box": [round(xyxy[0], 2), round(xyxy[1], 2),
                               round(xyxy[2], 2), round(xyxy[3], 2)]
                    })

        # ========== RETURN FILTERED DETECTIONS ==========
        return detections

# ========== CREATE GLOBAL DETECTOR INSTANCE ==========
# Membuat instance global ObjectDetector yang akan digunakan di seluruh aplikasi
# Instance ini akan di-import oleh recog_api.py dan modules lainnya
detector = ObjectDetector()

# ========== LOCAL TESTING FUNCTIONALITY ==========
# Code untuk testing local jika file dijalankan langsung (bukan di-import)
if __name__ == "__main__":
    # ========== PARSE COMMAND LINE ARGUMENTS ==========
    import sys
    # Ambil path image dari argument atau default ke test.jpg
    path = sys.argv[1] if len(sys.argv) > 1 else "test.jpg"
    # Ambil confidence threshold dari argument atau default 0.5
    confidence = float(sys.argv[2]) if len(sys.argv) > 2 else 0.5
    # Ambil model name dari argument atau default yolov8n
    model_name = sys.argv[3] if len(sys.argv) > 3 else "yolov8n"
    
    # ========== RUN LOCAL TEST ==========
    # Set model yang diminta untuk testing
    detector.set_model(model_name)
    # Jalankan detection pada image dan print results
    results = detector.detect_from_image(path, confidence)
    print(results)
