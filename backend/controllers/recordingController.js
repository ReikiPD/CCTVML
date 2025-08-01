const db = require("../db");
const nodemailer = require("nodemailer");
const path = require("path");
const fs = require("fs");

// Email configuration
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

// ========== Camera Management ==========
exports.addCamera = async (req, res) => {
  const { name, url } = req.body;
  try {
    const result = await db.query(
      "INSERT INTO cameras (name, url) VALUES ($1, $2) RETURNING *",
      [name, url]
    );
    res.json({ success: true, camera: result.rows[0] });
  } catch (err) {
    console.error("Failed to add camera:", err);
    res.status(500).json({ error: "Failed to add camera" });
  }
};

exports.getCameras = async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM cameras ORDER BY name");
    res.json({ success: true, cameras: result.rows });
  } catch (err) {
    console.error("Failed to get cameras:", err);
    res.status(500).json({ error: "Failed to get cameras" });
  }
};

// ========== Recording Management ==========
exports.startRecording = async (req, res) => {
  const { cameraId, triggerType } = req.body;
  try {
    const result = await db.query(
      "INSERT INTO recordings (camera_id, trigger_type) VALUES ($1, $2) RETURNING *",
      [cameraId, triggerType]
    );
    res.json({ success: true, recording: result.rows[0] });
  } catch (err) {
    console.error("Failed to start recording:", err);
    res.status(500).json({ error: "Failed to start recording" });
  }
};

exports.stopRecording = async (req, res) => {
  const { recordingId, filePath } = req.body;
  try {
    const result = await db.query(
      "UPDATE recordings SET end_time = CURRENT_TIMESTAMP, file_path = $1 WHERE id = $2 RETURNING *",
      [filePath, recordingId]
    );
    res.json({ success: true, recording: result.rows[0] });
  } catch (err) {
    console.error("Failed to stop recording:", err);
    res.status(500).json({ error: "Failed to stop recording" });
  }
};

exports.getRecordings = async (req, res) => {
  const { cameraId, startDate, endDate } = req.query;
  try {
    let query = "SELECT * FROM recordings WHERE 1=1";
    const params = [];
    let paramCount = 1;

    if (cameraId) {
      query += ` AND camera_id = $${paramCount}`;
      params.push(cameraId);
      paramCount++;
    }

    if (startDate) {
      query += ` AND start_time >= $${paramCount}`;
      params.push(startDate);
      paramCount++;
    }

    if (endDate) {
      query += ` AND start_time <= $${paramCount}`;
      params.push(endDate);
    }

    query += " ORDER BY start_time DESC";

    const result = await db.query(query, params);
    res.json({ success: true, recordings: result.rows });
  } catch (err) {
    console.error("Failed to get recordings:", err);
    res.status(500).json({ error: "Failed to get recordings" });
  }
};

// ========== Alert Management ==========
exports.setAlertConfig = async (req, res) => {
  const { cameraId, type, threshold, schedule } = req.body;
  try {
    const result = await db.query(
      "INSERT INTO alerts (camera_id, type, threshold, schedule) VALUES ($1, $2, $3, $4) RETURNING *",
      [cameraId, type, threshold, JSON.stringify(schedule)]
    );
    res.json({ success: true, alert: result.rows[0] });
  } catch (err) {
    console.error("Failed to set alert:", err);
    res.status(500).json({ error: "Failed to set alert" });
  }
};

exports.getAlertConfig = async (req, res) => {
  const { cameraId } = req.query;
  try {
    const result = await db.query("SELECT * FROM alerts WHERE camera_id = $1", [
      cameraId,
    ]);
    res.json({ success: true, alerts: result.rows });
  } catch (err) {
    console.error("Failed to get alerts:", err);
    res.status(500).json({ error: "Failed to get alerts" });
  }
};

// ========== Alert Processing ==========
exports.processDetection = async (cameraId, detections) => {
  try {
    // Get alert settings for this camera
    const alertSettings = await db.query(
      "SELECT * FROM alerts WHERE camera_id = $1 AND enabled = true",
      [cameraId]
    );

    for (const alert of alertSettings.rows) {
      // Check if we're within scheduled time
      if (alert.schedule) {
        const schedule = alert.schedule;
        if (schedule.enabled) {
          const now = new Date();
          const currentTime = now.getHours() * 60 + now.getMinutes();
          const [startHour, startMin] = schedule.start_time
            .split(":")
            .map(Number);
          const [endHour, endMin] = schedule.end_time.split(":").map(Number);
          const startTime = startHour * 60 + startMin;
          const endTime = endHour * 60 + endMin;

          if (currentTime < startTime || currentTime > endTime) {
            continue; // Skip if outside scheduled time
          }
        }
      }

      // Check if detection count exceeds threshold
      const personCount = detections.filter((d) => d.label === "person").length;
      if (personCount >= alert.threshold) {
        // Log the alert
        await db.query(
          "INSERT INTO alert_logs (alert_id, camera_id, detection_count) VALUES ($1, $2, $3)",
          [alert.id, cameraId, personCount]
        );

        // Send notification
        if (alert.type === "email") {
          await sendEmailAlert(cameraId, personCount);
        }
        // Add more notification types here (SMS, etc.)
      }
    }
  } catch (err) {
    console.error("Failed to process detection:", err);
  }
};

async function sendEmailAlert(cameraId, detectionCount) {
  try {
    // Get camera details
    const cameraResult = await db.query(
      "SELECT name FROM cameras WHERE id = $1",
      [cameraId]
    );
    const cameraName = cameraResult.rows[0]?.name || "Unknown Camera";

    // Get users to notify
    const userResult = await db.query(
      "SELECT email, notification_settings FROM users WHERE notification_settings->>'email' = 'true'"
    );

    for (const user of userResult.rows) {
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: user.email,
        subject: `Alert: Person Detected on ${cameraName}`,
        html: `
          <h2>Security Alert</h2>
          <p>Detection occurred on camera: <strong>${cameraName}</strong></p>
          <p>Number of people detected: <strong>${detectionCount}</strong></p>
          <p>Time: ${new Date().toLocaleString()}</p>
          <hr>
          <p>This is an automated message from your CCTV system.</p>
        `,
      };

      await transporter.sendMail(mailOptions);
    }
  } catch (err) {
    console.error("Failed to send email alert:", err);
  }
}

// ========== Analytics ==========
exports.getAnalytics = async (req, res) => {
  try {
    // Get detection counts by hour
    const hourlyStats = await db.query(`
      SELECT 
        date_trunc('hour', to_timestamp(timestamp_sec)) as hour,
        COUNT(*) as count
      FROM detections
      WHERE timestamp_sec >= extract(epoch from (now() - interval '24 hours'))
      GROUP BY hour
      ORDER BY hour
    `);

    // Get detection counts by camera
    const cameraStats = await db.query(`
      SELECT 
        c.name as camera_name,
        COUNT(d.id) as detection_count
      FROM cameras c
      LEFT JOIN detections d ON c.id = d.camera_id
      WHERE d.timestamp_sec >= extract(epoch from (now() - interval '24 hours'))
      GROUP BY c.name
    `);

    // Get alert statistics
    const alertStats = await db.query(`
      SELECT 
        c.name as camera_name,
        COUNT(al.id) as alert_count,
        COUNT(CASE WHEN al.notification_sent THEN 1 END) as notifications_sent
      FROM cameras c
      LEFT JOIN alert_logs al ON c.id = al.camera_id
      WHERE al.triggered_at >= now() - interval '24 hours'
      GROUP BY c.name
    `);

    res.json({
      success: true,
      analytics: {
        hourlyDetections: hourlyStats.rows,
        cameraStats: cameraStats.rows,
        alertStats: alertStats.rows,
      },
    });
  } catch (err) {
    console.error("Failed to get analytics:", err);
    res.status(500).json({ error: "Failed to get analytics" });
  }
};
