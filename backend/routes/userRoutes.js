const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const db = require("../db");
const bcrypt = require("bcrypt");

// Middleware untuk verifikasi token
const verifyToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res
      .status(401)
      .json({ success: false, message: "No token provided" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid token" });
  }
};

// Get user profile
router.get("/profile", verifyToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const query = "SELECT id, username, email FROM users WHERE id = $1";
    const { rows } = await db.query(query, [userId]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      user: rows[0],
    });
  } catch (error) {
    console.error("Error fetching user profile:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching user profile",
    });
  }
});

// Update user profile
router.put("/update", verifyToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { username, email, currentPassword, newPassword } = req.body;

    // Verify current password if trying to change password
    if (newPassword) {
      const passwordQuery = "SELECT password FROM users WHERE id = $1";
      const passwordResult = await db.query(passwordQuery, [userId]);

      if (passwordResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const validPassword = await bcrypt.compare(
        currentPassword,
        passwordResult.rows[0].password
      );

      if (!validPassword) {
        return res.status(400).json({
          success: false,
          message: "Current password is incorrect",
        });
      }
    }

    // Update user information
    let query, params;
    if (newPassword) {
      // If updating password along with other details
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      query = `
                UPDATE users 
                SET username = $1, email = $2, password = $3
                WHERE id = $4
                RETURNING id, username, email
            `;
      params = [username, email, hashedPassword, userId];
    } else {
      // If only updating username and email
      query = `
                UPDATE users 
                SET username = $1, email = $2
                WHERE id = $3
                RETURNING id, username, email
            `;
      params = [username, email, userId];
    }

    const { rows } = await db.query(query, params);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      message: "Profile updated successfully",
      user: rows[0],
    });
  } catch (error) {
    console.error("Error updating user profile:", error);
    res.status(500).json({
      success: false,
      message: "Error updating user profile",
    });
  }
});

module.exports = router;
