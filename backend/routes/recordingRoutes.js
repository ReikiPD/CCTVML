const express = require("express");
const router = express.Router();
const recordingController = require("../controllers/recordingController");

// Recording routes
router.post("/recordings/start", recordingController.startRecording);
router.post("/recordings/stop", recordingController.stopRecording);
router.get("/recordings", recordingController.getRecordings);

// Alert routes
router.post("/alerts/config", recordingController.setAlertConfig);
router.get("/alerts/config", recordingController.getAlertConfig);
router.post("/alerts", recordingController.processAlert);

// Analytics routes
router.get("/analytics", recordingController.getAnalytics);

module.exports = router;
