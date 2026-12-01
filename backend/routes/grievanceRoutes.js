
const express = require("express");
const router = express.Router();

const {
    submitGrievance,
    getMyGrievances,
    getGrievanceByTrackingId,
    assignGrievance,
    updateGrievanceStatus,
    addInternalNote,
    getOfficerGrievances,
    reopenGrievance
} = require("../controllers/grievanceController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Contractor routes
router.post(
    "/submit",
    protect,
    authorize("contractor"),
    submitGrievance
);

router.get(
    "/my-grievances",
    protect,
    authorize("contractor"),
    getMyGrievances
);

router.get(
    "/track/:trackingId",
    protect,
    authorize("contractor"),
    getGrievanceByTrackingId
);

router.patch(
    "/:id/reopen",
    protect,
    authorize("contractor"),
    reopenGrievance
);

// Officer and admin routes
router.get(
    "/officer",
    protect,
    authorize("officer", "admin"),
    getOfficerGrievances
);

router.patch(
    "/:id/assign",
    protect,
    authorize("admin"),
    assignGrievance
);

router.patch(
    "/:id/status",
    protect,
    authorize("officer", "admin"),
    updateGrievanceStatus
);

router.post(
    "/:id/notes",
    protect,
    authorize("officer", "admin"),
    addInternalNote
);

module.exports = router;
