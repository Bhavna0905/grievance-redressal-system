
const express = require("express");
const router = express.Router();

const {
    submitGrievance,
    getMyGrievances,
    getGrievanceByTrackingId,
    assignGrievance,
    updateGrievanceStatus,
    addInternalNote,
    downloadInternalAttachment,
    getOfficerGrievances,
    reopenGrievance,
    closeGrievance
} = require("../controllers/grievanceController");

const { protect, authorize } = require("../middleware/authMiddleware");

const uploadInternalAttachment = require("../middleware/internalUploadMiddleware");

// ==============================
// CONTRACTOR ROUTES
// ==============================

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
    "/:id/close",
    protect,
    authorize("contractor"),
    closeGrievance
);

router.patch(
    "/:id/reopen",
    protect,
    authorize("contractor"),
    reopenGrievance
);

// ==============================
// OFFICER AND ADMIN ROUTES
// ==============================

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

// Add internal note
router.post(
    "/:id/notes",
    protect,
    authorize("officer", "admin"),
    addInternalNote
);

router.get(
    "/:id/internal-attachments/:attachmentIndex",
    protect,
    authorize("officer", "admin"),
    downloadInternalAttachment
);

// Upload internal attachment
router.post(
    "/:id/internal-attachments",
    protect,
    authorize("officer", "admin"),
    uploadInternalAttachment.single("attachment"),
    async (req, res) => {
        try {
            const Grievance = require("../models/Grievance");

            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: "Please upload an attachment"
                });
            }

            const grievance = await Grievance.findById(req.params.id);

            if (!grievance) {
                return res.status(404).json({
                    success: false,
                    message: "Grievance not found"
                });
            }

            if (
                req.user.role === "officer" &&
                grievance.assignedTo?.toString() !== req.user._id.toString()
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This grievance is not assigned to you"
                });
            }

            const filePath = `uploads/internal/${req.file.filename}`;

            grievance.internalAttachments.push(filePath);

            await grievance.save();

            res.status(201).json({
                success: true,
                message: "Internal attachment uploaded successfully"
            });

        } catch (error) {
            console.error("Internal attachment error:", error);

            res.status(500).json({
                success: false,
                message: "Error uploading internal attachment"
            });
        }
    }
);

module.exports = router;
