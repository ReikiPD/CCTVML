# python-service/alert_service.py

import json
import aiohttp
from datetime import datetime

async def send_alert(person_count: int, camera_id: str = None):
    """Send alert to Node.js backend when person count threshold is exceeded."""
    try:
        async with aiohttp.ClientSession() as session:
            alert_data = {
                "personCount": person_count,
                "timestamp": datetime.now().isoformat(),
                "cameraId": camera_id
            }
            async with session.post(
                "http://localhost:5000/api/alerts",
                json=alert_data
            ) as response:
                return await response.json()
    except Exception as e:
        print(f"Failed to send alert: {e}")
        return None

async def process_detection_frame(frame, person_count: int, camera_id: str = None):
    """Process a frame with detections and handle alert if needed."""
    await send_alert(person_count, camera_id)
