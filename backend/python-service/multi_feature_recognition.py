# ========== MULTI-FEATURE PERSON RECOGNITION MODULE ==========
# Module untuk pengenalan orang menggunakan kombinasi fitur wajah, warna pakaian, dan bentuk tubuh
# Diintegrasikan dengan YOLO detection untuk tracking orang dalam video stream

import cv2
import numpy as np
import pandas as pd
import time
import platform
import os
import csv
from pathlib import Path

# Import untuk alert system
if platform.system() == "Windows":
    try:
        import winsound
    except ImportError:
        winsound = None

class MultiFeatureRecognition:
    def __init__(self):
        """Initialize multi-feature recognition system."""
        self.known_person_features = {}  # {person_id: combined_features}
        self.person_total_duration = {}  # {person_id: total_duration_seconds}
        self.person_last_seen = {}       # {person_id: last_seen_timestamp}
        self.person_confidence = {}      # {person_id: confidence_score}
        self.person_positions = {}       # {person_id: (x_center, y_center)}
        self.detecting = {}              # {person_id: start_timestamp}
        self.alert_frames = {}           # {person_id: frames_left_for_overlay_alert}
        self.id_counter = 0              # Counter untuk ID unik
        
        # Load face cascade for face detection
        try:
            self.face_cascade = cv2.CascadeClassifier(
                cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
            )
        except Exception as e:
            print(f"Warning: Could not load face cascade: {e}")
            self.face_cascade = None
        
        # Settings
        self.similarity_threshold = 0.70
        self.distance_threshold = 200
        self.alarm_enabled = True
        
        print("✅ Multi-Feature Recognition System initialized")

    def beep_alert(self):
        """Bunyi beep singkat sebagai alert."""
        if platform.system() == "Windows" and winsound:
            try:
                winsound.Beep(800, 200)  # frequency, duration
            except:
                pass
        else:
            try:
                print("\a")  # ASCII bell character
            except:
                pass

    def extract_face_features(self, frame, box):
        """Ekstrak fitur wajah sederhana menggunakan OpenCV."""
        try:
            if self.face_cascade is None:
                return None
                
            x1, y1, x2, y2 = map(int, box)
            person_roi = frame[y1:y2, x1:x2]
            
            if person_roi.size == 0:
                return None
            
            gray = cv2.cvtColor(person_roi, cv2.COLOR_BGR2GRAY)
            faces = self.face_cascade.detectMultiScale(gray, 1.1, 4)
            
            if len(faces) > 0:
                # Use the largest face
                face = max(faces, key=lambda f: f[2] * f[3])
                fx, fy, fw, fh = face
                face_roi = gray[fy:fy+fh, fx:fx+fw]
                
                # Simple feature extraction: histogram
                hist = cv2.calcHist([face_roi], [0], None, [256], [0, 256])
                return hist.flatten()[:50]  # Take first 50 bins
            
            return None
            
        except Exception as e:
            print(f"Error extracting face features: {e}")
            return None

    def extract_person_features(self, frame, box):
        """Ekstrak fitur lengkap dari orang (bukan hanya wajah)."""
        try:
            x1, y1, x2, y2 = map(int, box)
            person_roi = frame[y1:y2, x1:x2]
            
            if person_roi.size == 0:
                return None
            
            # Feature 1: Color histogram
            hist_b = cv2.calcHist([person_roi], [0], None, [32], [0, 256])
            hist_g = cv2.calcHist([person_roi], [1], None, [32], [0, 256])
            hist_r = cv2.calcHist([person_roi], [2], None, [32], [0, 256])
            color_features = np.concatenate([hist_b.flatten(), hist_g.flatten(), hist_r.flatten()])
            
            # Feature 2: Aspect ratio and size
            height, width = person_roi.shape[:2]
            aspect_ratio = width / height if height > 0 else 0
            size_features = np.array([aspect_ratio, width, height])
            
            # Feature 3: Face features (if available)
            face_features = self.extract_face_features(frame, box)
            if face_features is not None:
                # Combine all features
                combined_features = np.concatenate([color_features[:30], size_features, face_features[:20]])
            else:
                # Use only color and size features
                combined_features = np.concatenate([color_features[:30], size_features])
            
            return combined_features
            
        except Exception as e:
            print(f"Error extracting person features: {e}")
            return None

    def calculate_similarity(self, features1, features2):
        """Hitung similarity antara dua set fitur."""
        if features1 is None or features2 is None:
            return 0.0
        
        try:
            # Ensure same length
            min_len = min(len(features1), len(features2))
            features1 = features1[:min_len]
            features2 = features2[:min_len]
            
            # Normalize features
            features1_norm = features1 / (np.linalg.norm(features1) + 1e-7)
            features2_norm = features2 / (np.linalg.norm(features2) + 1e-7)
            
            # Calculate cosine similarity
            similarity = np.dot(features1_norm, features2_norm)
            return max(0.0, min(1.0, similarity))  # Clamp to [0, 1]
            
        except Exception as e:
            print(f"Error calculating similarity: {e}")
            return 0.0

    def find_matching_person(self, new_features, threshold=None):
        """Find matching person in known persons database."""
        if threshold is None:
            threshold = self.similarity_threshold
        
        if new_features is None or len(self.known_person_features) == 0:
            return None, 0.0
        
        best_match_id = None
        best_similarity = 0.0
        
        for person_id, known_features in self.known_person_features.items():
            similarity = self.calculate_similarity(new_features, known_features)
            if similarity > best_similarity and similarity >= threshold:
                best_similarity = similarity
                best_match_id = person_id
        
        return best_match_id, best_similarity

    def process_detection(self, frame, detection, now=None):
        """Process a single detection and return enhanced detection data."""
        if now is None:
            now = time.time()
        
        try:
            # Extract detection data
            label = detection.get('label', 'person')
            confidence = detection.get('confidence', 0.0)
            box = detection.get('box', [0, 0, 0, 0])
            
            # Extract features
            features = self.extract_person_features(frame, box)
            has_face = self.extract_face_features(frame, box) is not None
            
            # Find matching person
            matching_person_id, similarity_score = self.find_matching_person(features)
            
            if matching_person_id is not None:
                # Existing person
                person_id = matching_person_id
                is_new_person = False
                
                # Update last seen time
                self.person_last_seen[person_id] = now
                
                # Update features (weighted average)
                if features is not None:
                    old_features = self.known_person_features[person_id]
                    self.known_person_features[person_id] = 0.8 * old_features + 0.2 * features
                
            else:
                # New person
                self.id_counter += 1
                person_id = self.id_counter
                is_new_person = True
                similarity_score = 0.0
                
                # Store new person data
                if features is not None:
                    self.known_person_features[person_id] = features
                self.person_total_duration[person_id] = 0.0
                self.person_last_seen[person_id] = now
                self.person_confidence[person_id] = confidence
                self.detecting[person_id] = now
                
                # Trigger alert for new person
                if self.alarm_enabled:
                    self.beep_alert()
                    self.alert_frames[person_id] = 30  # Show alert for 30 frames
                
                print(f"🆕 New person detected: Person {person_id}")
            
            # Update position
            x1, y1, x2, y2 = box
            center_x = (x1 + x2) / 2
            center_y = (y1 + y2) / 2
            self.person_positions[person_id] = (center_x, center_y)
            
            # Calculate session duration
            session_duration = now - self.detecting.get(person_id, now)
            
            # Update total duration
            if person_id in self.person_total_duration:
                self.person_total_duration[person_id] += 0.1  # Approximate frame interval
            
            # Return enhanced detection
            return {
                'label': label,
                'confidence': confidence,
                'box': box,
                'person_id': person_id,
                'is_new_person': is_new_person,
                'similarity_score': similarity_score,
                'has_face': has_face,
                'session_duration': session_duration,
                'total_duration': self.person_total_duration.get(person_id, 0.0)
            }
            
        except Exception as e:
            print(f"Error processing detection: {e}")
            return None

    def get_active_persons(self, current_time=None):
        """Get list of currently active persons."""
        if current_time is None:
            current_time = time.time()
        
        active_persons = []
        timeout = 5.0  # 5 seconds timeout
        
        for person_id, last_seen in self.person_last_seen.items():
            if current_time - last_seen <= timeout:
                session_duration = current_time - self.detecting.get(person_id, current_time)
                total_duration = self.person_total_duration.get(person_id, 0.0)
                
                active_persons.append({
                    'person_id': person_id,
                    'session_duration': session_duration,
                    'total_duration': total_duration,
                    'last_seen': current_time - last_seen
                })
        
        return active_persons

    def cleanup_inactive_persons(self, current_time=None):
        """Remove inactive persons from tracking."""
        if current_time is None:
            current_time = time.time()
        
        timeout = 30.0  # 30 seconds timeout for cleanup
        inactive_persons = []
        
        persons_to_remove = []
        for person_id, last_seen in self.person_last_seen.items():
            if current_time - last_seen > timeout:
                inactive_persons.append({
                    'person_id': person_id,
                    'total_duration': self.person_total_duration.get(person_id, 0.0)
                })
                persons_to_remove.append(person_id)
        
        # Remove inactive persons
        for person_id in persons_to_remove:
            self.person_last_seen.pop(person_id, None)
            self.detecting.pop(person_id, None)
            self.alert_frames.pop(person_id, None)
            # Keep features and total duration for potential re-recognition
        
        return inactive_persons

    def reset_all_data(self):
        """Reset all tracking data."""
        self.known_person_features.clear()
        self.person_total_duration.clear()
        self.person_last_seen.clear()
        self.person_confidence.clear()
        self.person_positions.clear()
        self.detecting.clear()
        self.alert_frames.clear()
        self.id_counter = 0
        print("🔄 All recognition data reset")

    def get_recognition_stats(self):
        """Get current recognition statistics."""
        current_time = time.time()
        active_persons = self.get_active_persons(current_time)
        
        max_duration = 0.0
        if self.person_total_duration:
            max_duration = max(self.person_total_duration.values())
        
        return {
            'active_persons': len(active_persons),
            'total_known_persons': len(self.known_person_features),
            'max_duration_seconds': max_duration,
            'alarm_enabled': self.alarm_enabled,
            'similarity_threshold': self.similarity_threshold
        }

# Global instance
multi_feature_recognizer = MultiFeatureRecognition()
