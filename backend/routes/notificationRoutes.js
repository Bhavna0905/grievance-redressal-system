const express = require("express");
const router = express.Router();

const {
    getMyNotifications,
    markNotificationRead
} = require("../controllers/notificationController");

const { protect } = require("../middleware/authMiddleware");

// Logged-in user can view only their own notifications
router.get("/", protect, getMyNotifications);

// Mark one of the logged-in user's notifications as read
router.patch("/:id/read", protect, markNotificationRead);

module.exports = router;
