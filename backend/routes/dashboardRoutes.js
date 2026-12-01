const express = require("express");
const router = express.Router();

const { getAdminDashboard } = require("../controllers/dashboardController");
const { protect, authorize } = require("../middleware/authMiddleware");

// Dashboard analytics are restricted to administrators.
router.get(
    "/",
    protect,
    authorize("admin"),
    getAdminDashboard
);

module.exports = router;
