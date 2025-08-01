// routes/detectRoutes.js

const express = require("express");
const router = express.Router();
const {
  uploadSingle,
  authenticateToken,
} = require("../middlewares/uploadMiddleware.js");
const detectController = require("../controllers/detectController.js");

// === Auth ===
router.post("/register", detectController.register);
router.post("/login", detectController.login);

// === User Profile & AI Settings ===
// Protected routes: but register/login are open, the rest require a valid JWT
router.get(
  "/user/profile",
  authenticateToken,
  detectController.getUserProfile
);
router.put(
  "/user/profile",
  authenticateToken,
  detectController.updateUserProfile
);

router.get(
  "/settings/ai",
  authenticateToken,
  detectController.getAISettings
);
router.post(
  "/settings/ai",
  authenticateToken,
  detectController.updateAISettings
);

// === Object Detection ===
// Simple image detection (no auth or with auth if you like)
router.post(
  "/detect",
  authenticateToken,
  uploadSingle,
  detectController.detect
);

// Stream detection (MJPEG/RTSP)
router.get(
  "/detect-stream",
  authenticateToken,
  detectController.detectStream
);

// Video file detection
router.post(
  "/detect-video",
  authenticateToken,
  uploadSingle,
  detectController.detectVideo
);

// Multi-feature recognition (image + ID tracking)
router.post(
  "/detect-with-recognition",
  authenticateToken,
  uploadSingle,
  detectController.detectWithRecognition
);
router.get(
  "/recognition-stats",
  authenticateToken,
  detectController.getRecognitionStats
);
router.post(
  "/recognition-reset",
  authenticateToken,
  detectController.resetRecognition
);
router.post(
  "/recognition-settings",
  authenticateToken,
  detectController.updateRecognitionSettings
);

// === Push Notification ===
router.post(
  "/subscribe",
  authenticateToken,
  detectController.subscribeNotification
);
router.post(
  "/unsubscribe",
  authenticateToken,
  detectController.unsubscribeNotification
);

// === Logs & Statistik ===
// Detection logs (with track_id & duration)
router.get(
  "/logs",
  authenticateToken,
  detectController.getDetectionLogs
);

// Clear tables
router.delete(
  "/clear/detections",
  authenticateToken,
  detectController.clearDetections
);
router.delete(
  "/clear/logs",
  authenticateToken,
  detectController.clearDetectionLogs
);

// Stats endpoints
router.get(
  "/stats/by-date",
  authenticateToken,
  detectController.statsByDate
);
router.get(
  "/stats/by-hour",
  authenticateToken,
  detectController.statsByHour
);

// === Admin endpoints ===
// List all users, detections, logs, subscriptions
router.get(
  "/users",
  authenticateToken,
  detectController.getAllUsers
);
router.get(
  "/detections",
  authenticateToken,
  detectController.getAllDetections
);
router.get(
  "/detection-logs",
  authenticateToken,
  detectController.getAllDetectionLogs
);
router.get(
  "/subscriptions",
  authenticateToken,
  detectController.getAllSubscriptions
);

// === Dashboard summary ===
router.get(
  "/dashboard/summary",
  authenticateToken,
  detectController.getDashboardSummary
);

module.exports = router;
