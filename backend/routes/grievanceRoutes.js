
const express = require("express");
const router = express.Router();

const {
    submitGrievance,
    getMyGrievances,
    getGrievanceByTrackingId
} = require("../controllers/grievanceController");

const { protect } = require("../middleware/authMiddleware");

// Submit grievance
router.post("/submit", protect, submitGrievance);

// Get all grievances of logged-in contractor
router.get("/my-grievances", protect, getMyGrievances);

// Track grievance using tracking ID
router.get("/track/:trackingId", protect, getGrievanceByTrackingId);

module.exports = router;
