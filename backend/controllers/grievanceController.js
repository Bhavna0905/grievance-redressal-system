
const Grievance = require("../models/Grievance");
const User = require("../models/User");

const {
    calculateSLADeadline,
    calculateWorkingMilliseconds,
    addWorkingMilliseconds
} = require("../services/slaService");

const { getCurrentTime } = require("../services/testClockService");

const contractorGrievanceFields =
    "-internalNotes -internalAttachments -__v";

const SLA_RULES = {
    L1: { acknowledgementDays: 2, resolutionDays: 7 },
    L2: { acknowledgementDays: 5, resolutionDays: 5 },
    L3: { acknowledgementDays: 5, resolutionDays: 5 }
};

// Set SLA deadlines for the assigned officer level
const setSLADeadlines = async (grievance, level, startDate) => {
    const rules = SLA_RULES[level];

    if (!rules) {
        throw new Error("Invalid SLA officer level");
    }

    grievance.slaStartedAt = startDate;

    grievance.acknowledgementDeadline =
        await calculateSLADeadline(
            startDate,
            rules.acknowledgementDays
        );

    grievance.resolutionDeadline =
        await calculateSLADeadline(
            startDate,
            rules.resolutionDays
        );
};

// 1. Submit grievance
const submitGrievance = async (req, res) => {
    try {
        const {
            title,
            description,
            category,
            priority,
            attachments,
            packageName,
            claimAmount,
            relatedReference
        } = req.body;

        if (!title || !description || !category) {
            return res.status(400).json({
                success: false,
                message: "Title, description and category are required"
            });
        }

        // Use Test Clock time instead of actual server time
        const submittedAt = await getCurrentTime();

        const grievance = new Grievance({
            title,
            description,
            category,
            priority,
            attachments,
            packageName,
            claimAmount,
            relatedReference,
            submittedBy: req.user._id,
            status: "Submitted",
            statusHistory: [{
                fromStatus: null,
                toStatus: "Submitted",
                changedBy: req.user._id,
                remarks: "Grievance submitted"
            }]
        });

        await setSLADeadlines(
            grievance,
            "L1",
            submittedAt
        );

        await grievance.save();

        res.status(201).json({
            success: true,
            message: "Grievance submitted successfully",
            grievance
        });
    } catch (error) {
        console.error("Submit error:", error);

        res.status(500).json({
            success: false,
            message: "Server error while submitting grievance"
        });
    }
};

// 2. Contractor grievances
const getMyGrievances = async (req, res) => {
    try {
        const grievances = await Grievance.find({
            submittedBy: req.user._id
        })
            .select(contractorGrievanceFields)
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: grievances.length,
            grievances
        });
    } catch (error) {
        console.error("Fetch grievances error:", error);

        res.status(500).json({
            success: false,
            message: "Error fetching grievances"
        });
    }
};

// 3. Track grievance
const getGrievanceByTrackingId = async (req, res) => {
    try {
        const grievance = await Grievance.findOne({
            trackingId: req.params.trackingId.toUpperCase(),
            submittedBy: req.user._id
        }).select(contractorGrievanceFields);

        if (!grievance) {
            return res.status(404).json({
                success: false,
                message: "Grievance not found"
            });
        }

        res.status(200).json({
            success: true,
            grievance
        });
    } catch (error) {
        console.error("Tracking error:", error);

        res.status(500).json({
            success: false,
            message: "Error tracking grievance"
        });
    }
};

// 4. Admin assigns officer
const assignGrievance = async (req, res) => {
    try {
        const { officerId } = req.body;

        if (!officerId) {
            return res.status(400).json({
                success: false,
                message: "Officer ID is required"
            });
        }

        const grievance = await Grievance.findById(req.params.id);

        if (!grievance) {
            return res.status(404).json({
                success: false,
                message: "Grievance not found"
            });
        }

        const officer = await User.findById(officerId);

        if (
            !officer ||
            officer.role !== "officer" ||
            !officer.isActive ||
            !officer.officerLevel
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid or inactive officer"
            });
        }

        const previousStatus = grievance.status;

        grievance.assignedTo = officer._id;
        grievance.assignedLevel = officer.officerLevel;

        // Preserve the original SLA start time.
        await setSLADeadlines(
            grievance,
            officer.officerLevel,
            grievance.slaStartedAt || grievance.createdAt
        );

        grievance.statusHistory.push({
            fromStatus: previousStatus,
            toStatus: previousStatus,
            changedBy: req.user._id,
            remarks: `Assigned to ${officer.officerLevel} officer`
        });

        await grievance.save();

        res.status(200).json({
            success: true,
            message: "Grievance assigned successfully",
            grievance
        });
    } catch (error) {
        console.error("Assignment error:", error);

        res.status(500).json({
            success: false,
            message: "Server error while assigning grievance"
        });
    }
};

// 5. Allowed status transitions
const allowedTransitions = {
    Submitted: ["Acknowledged"],
    Acknowledged: ["Under Review"],
    "Under Review": ["Awaiting Contractor", "Resolved"],
    "Awaiting Contractor": ["Under Review"],
    Resolved: ["Closed"],
    Closed: [],
    Reopened: ["Under Review"]
};

// 6. Update grievance status
const updateGrievanceStatus = async (req, res) => {
    try {
        const { status, remarks } = req.body;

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

        if (!SLA_RULES[grievance.assignedLevel]) {
            return res.status(400).json({
                success: false,
                message: "An officer must be assigned before updating status"
            });
        }

        const allowed = allowedTransitions[grievance.status] || [];

        if (!allowed.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot change status from ${grievance.status} to ${status}`
            });
        }

        const previousStatus = grievance.status;

        // Use simulated time for SLA events
        const now = await getCurrentTime();

        // Acknowledgement completed
        if (status === "Acknowledged") {
            grievance.acknowledgementCompletedAt = now;
        }

        // Pause both SLA clocks when waiting for contractor
        if (status === "Awaiting Contractor") {
            if (grievance.isSlaPaused) {
                return res.status(400).json({
                    success: false,
                    message: "SLA is already paused"
                });
            }

            grievance.isSlaPaused = true;
            grievance.slaPausedAt = now;

            grievance.slaPauseHistory.push({
                pausedAt: now,
                resumedAt: null,
                durationMs: 0
            });
        }

        // Resume both SLA clocks
        if (
            status === "Under Review" &&
            previousStatus === "Awaiting Contractor"
        ) {
            if (!grievance.isSlaPaused || !grievance.slaPausedAt) {
                return res.status(400).json({
                    success: false,
                    message: "SLA pause record is missing"
                });
            }

            const pausedAt = grievance.slaPausedAt;

            const pausedWorkingMs =
                await calculateWorkingMilliseconds(
                    pausedAt,
                    now
                );

            // Extend acknowledgement deadline if still pending
            if (
                grievance.acknowledgementDeadline &&
                !grievance.acknowledgementCompletedAt &&
                pausedWorkingMs > 0
            ) {
                grievance.acknowledgementDeadline =
                    await addWorkingMilliseconds(
                        grievance.acknowledgementDeadline,
                        pausedWorkingMs
                    );
            }

            // Extend resolution deadline
            if (
                grievance.resolutionDeadline &&
                pausedWorkingMs > 0
            ) {
                grievance.resolutionDeadline =
                    await addWorkingMilliseconds(
                        grievance.resolutionDeadline,
                        pausedWorkingMs
                    );
            }

            const wallClockDuration =
                now.getTime() - pausedAt.getTime();

            grievance.totalPausedDurationMs =
                (grievance.totalPausedDurationMs || 0) +
                wallClockDuration;

            const latestPause =
                grievance.slaPauseHistory[
                    grievance.slaPauseHistory.length - 1
                ];

            if (latestPause && !latestPause.resumedAt) {
                latestPause.resumedAt = now;
                latestPause.durationMs = wallClockDuration;
            }

            grievance.slaPausedAt = null;
            grievance.isSlaPaused = false;
        }

        // Resolution completed
        if (status === "Resolved") {
            grievance.resolutionRemarks = remarks || "";
            grievance.resolutionCompletedAt = now;
        }

        grievance.status = status;

        grievance.statusHistory.push({
            fromStatus: previousStatus,
            toStatus: status,
            changedBy: req.user._id,
            remarks: remarks || ""
        });

        await grievance.save();

        res.status(200).json({
            success: true,
            message: "Grievance status updated successfully",
            grievance
        });
    } catch (error) {
        console.error("Status update error:", error);

        res.status(500).json({
            success: false,
            message: "Server error while updating status"
        });
    }
};

// 7. Add internal note
const addInternalNote = async (req, res) => {
    try {
        const { message } = req.body;

        if (!message || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Note message is required"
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

        grievance.internalNotes.push({
            message: message.trim(),
            addedBy: req.user._id
        });

        await grievance.save();

        res.status(201).json({
            success: true,
            message: "Internal note added successfully"
        });
    } catch (error) {
        console.error("Internal note error:", error);

        res.status(500).json({
            success: false,
            message: "Error adding internal note"
        });
    }
};


const fs = require("fs");

// Securely download an internal attachment
const downloadInternalAttachment = async (req, res) => {
    try {
        const { id, attachmentIndex } = req.params;

        const index = Number(attachmentIndex);

        if (!Number.isInteger(index) || index < 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid attachment index"
            });
        }

        const grievance = await Grievance.findById(id);

        if (!grievance) {
            return res.status(404).json({
                success: false,
                message: "Grievance not found"
            });
        }

        // Only assigned officers and admins can access
        if (
            req.user.role === "officer" &&
            grievance.assignedTo?.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "This grievance is not assigned to you"
            });
        }

        if (
            !grievance.internalAttachments ||
            index >= grievance.internalAttachments.length
        ) {
            return res.status(404).json({
                success: false,
                message: "Internal attachment not found"
            });
        }

        const filename = path.basename(
            grievance.internalAttachments[index]
        );

        const filePath = path.join(
            __dirname,
            "../uploads/internal",
            filename
        );

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: "Attachment file not found"
            });
        }

        return res.download(filePath);

    } catch (error) {
        console.error("Internal download error:", error);

        return res.status(500).json({
            success: false,
            message: "Error downloading internal attachment"
        });
    }
};


// 8. Officer/admin dashboard
const getOfficerGrievances = async (req, res) => {
    try {
        const filter = req.user.role === "officer"
            ? { assignedTo: req.user._id }
            : {};

        const grievances = await Grievance.find(filter)
            .populate("submittedBy", "name email")
            .populate("assignedTo", "name email officerLevel")
            .populate("internalNotes.addedBy", "name officerLevel")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: grievances.length,
            grievances
        });
    } catch (error) {
        console.error("Officer dashboard error:", error);

        res.status(500).json({
            success: false,
            message: "Error fetching officer grievances"
        });
    }
};

// 9. Contractor reopens grievance
const reopenGrievance = async (req, res) => {
    try {
        const grievance = await Grievance.findOne({
            _id: req.params.id,
            submittedBy: req.user._id
        });

        if (!grievance) {
            return res.status(404).json({
                success: false,
                message: "Grievance not found"
            });
        }

        if (!["Resolved", "Closed"].includes(grievance.status)) {
            return res.status(400).json({
                success: false,
                message: "Only resolved or closed grievances can be reopened"
            });
        }

        if (!SLA_RULES[grievance.assignedLevel]) {
            return res.status(400).json({
                success: false,
                message: "Cannot reopen grievance without an assigned officer"
            });
        }

        const previousStatus = grievance.status;
        const now = await getCurrentTime();

        grievance.status = "Reopened";
        grievance.resolutionCompletedAt = null;

        const rules = SLA_RULES[grievance.assignedLevel];

        // Start a fresh resolution SLA for reopened grievance
        grievance.resolutionDeadline =
            await calculateSLADeadline(
                now,
                rules.resolutionDays
            );

        grievance.statusHistory.push({
            fromStatus: previousStatus,
            toStatus: "Reopened",
            changedBy: req.user._id,
            remarks: req.body.remarks || "Reopened by contractor"
        });

        await grievance.save();

        res.status(200).json({
            success: true,
            message: "Grievance reopened successfully",
            grievance: {
                trackingId: grievance.trackingId,
                status: grievance.status,
                statusHistory: grievance.statusHistory
            }
        });
    } catch (error) {
        console.error("Reopen error:", error);

        res.status(500).json({
            success: false,
            message: "Server error while reopening grievance"
        });
    }
};

module.exports = {
    submitGrievance,
    getMyGrievances,
    getGrievanceByTrackingId,
    assignGrievance,
    updateGrievanceStatus,
    addInternalNote,
    downloadInternalAttachment,
    getOfficerGrievances,
    reopenGrievance
};
