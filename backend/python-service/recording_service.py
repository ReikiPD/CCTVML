# python-service/recording_service.py

import os
import cv2
from datetime import datetime
from pathlib import Path

class RecordingService:
    def __init__(self):
        self.recordings = {}
        self.recording_dir = Path("record")
        self.recording_dir.mkdir(exist_ok=True)

    async def start_recording(self, stream_url: str) -> str:
        """Start recording from a stream."""
        if stream_url in self.recordings:
            return self.recordings[stream_url]["file_path"]

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        file_path = str(self.recording_dir / f"recording_{timestamp}.mp4")

        cap = cv2.VideoCapture(stream_url)
        if not cap.isOpened():
            raise ValueError("Could not open stream for recording")

        fps = cap.get(cv2.CAP_PROP_FPS)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        
        # Use H.264 codec
        fourcc = cv2.VideoWriter_fourcc(*'avc1')
        out = cv2.VideoWriter(file_path, fourcc, fps, (width, height))
        
        self.recordings[stream_url] = {
            'cap': cap,
            'out': out,
            'start_time': datetime.now(),
            'file_path': file_path
        }

        return file_path

    async def stop_recording(self, stream_url: str) -> bool:
        """Stop recording and release resources."""
        if stream_url in self.recordings:
            rec = self.recordings[stream_url]
            rec['cap'].release()
            rec['out'].release()
            file_path = rec['file_path']
            del self.recordings[stream_url]
            return file_path
        return None

    def write_frame(self, stream_url: str, frame) -> bool:
        """Write a frame to the recording if active."""
        if stream_url in self.recordings:
            self.recordings[stream_url]['out'].write(frame)
            return True
        return False

    def cleanup_old_recordings(self, days: int):
        """Remove recordings older than specified days."""
        try:
            current_time = datetime.now()
            for recording_file in self.recording_dir.glob("*.mp4"):
                file_time = datetime.fromtimestamp(recording_file.stat().st_mtime)
                if (current_time - file_time).days >= days:
                    recording_file.unlink()
        except Exception as e:
            print(f"Error cleaning up recordings: {e}")

# Create global instance
recording_service = RecordingService()
