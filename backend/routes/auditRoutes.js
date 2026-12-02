
const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const {
    getGrievanceAuditLogs
} = require("../controllers/auditController");

router.get(
    "/:grievanceId",
    protect,
    authorize("admin"),
    getGrievanceAuditLogs
);

module.exports = router;
