
const Grievance = require("../models/Grievance");
const User = require("../models/User");

const {
    calculateSLADeadline,
    addWorkingDays,
    isWorkingDay,
    getISTParts
} = require("../services/slaService");

const contractorGrievanceFields = "-internalNotes -__v";

const SLA_RULES = {
    L1: { acknowledgementDays: 2, resolutionDays: 7 },
    L2: { acknowledgementDays: 5, resolutionDays: 5 },
    L3: { acknowledgementDays: 5, resolutionDays: 5 }
};

// Count working dates after pause date through resume date.
// Same-day pause/resume does not add a full working day.
const countPausedWorkingDays = async (pausedAt, resumedAt) => {
    const start = getISTParts(pausedAt);
    const end = getISTParts(resumedAt);

    let current = new Date(Date.UTC(
        start.year, start.month - 1, start.day
    ));

    const endDate = new Date(Date.UTC(
        end.year, end.month - 1, end.day
    ));

    let count = 0;

    while (current < endDate) {
        current.setUTCDate(current.getUTCDate() + 1);

        const date = new Date(Date.UTC(
            current.getUTCFullYear(),
            current.getUTCMonth(),
            current.getUTCDate(),
            9
        ));

        if (await isWorkingDay(date)) {
            count++;
        }
    }

    return count;
};

// Calculate deadlines for a grievance at a particular officer level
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

        const submittedAt = new Date();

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

        // Initial SLA uses L1 rules until admin assigns an officer.
        await setSLADeadlines(grievance, "L1", submittedAt);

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

        // SLA remains based on original submission time.
        await setSLADeadlines(
            grievance,
            officer.officerLevel,
            grievance.createdAt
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
        const now = new Date();

        // Acknowledgement completed
        if (status === "Acknowledged") {
            grievance.acknowledgementCompletedAt = now;
        }

        // Pause SLA when waiting for contractor
        if (status === "Awaiting Contractor") {
            grievance.isSlaPaused = true;
            grievance.slaPausedAt = now;

            grievance.slaPauseHistory.push({
                pausedAt: now,
                resumedAt: null,
                durationMs: 0
            });
        }

        // Resume SLA when contractor responds
        if (
            status === "Under Review" &&
            previousStatus === "Awaiting Contractor"
        ) {
            if (grievance.isSlaPaused && grievance.slaPausedAt) {
                const pausedAt = grievance.slaPausedAt;

                const pausedWorkingDays =
                    await countPausedWorkingDays(pausedAt, now);

                // Extend both deadlines by paused working days.
                if (pausedWorkingDays > 0) {
                    if (grievance.acknowledgementDeadline) {
                        grievance.acknowledgementDeadline =
                            await addWorkingDays(
                                grievance.acknowledgementDeadline,
                                pausedWorkingDays
                            );
                    }

                    if (grievance.resolutionDeadline) {
                        grievance.resolutionDeadline =
                            await addWorkingDays(
                                grievance.resolutionDeadline,
                                pausedWorkingDays
                            );
                    }
                }

                grievance.totalPausedDurationMs =
                    (grievance.totalPausedDurationMs || 0) +
                    (now.getTime() - pausedAt.getTime());

                const latestPause =
                    grievance.slaPauseHistory[
                        grievance.slaPauseHistory.length - 1
                    ];

                if (latestPause && !latestPause.resumedAt) {
                    latestPause.resumedAt = now;
                    latestPause.durationMs =
                        now.getTime() - pausedAt.getTime();
                }

                grievance.slaPausedAt = null;
                grievance.isSlaPaused = false;
            }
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
        const now = new Date();

        grievance.status = "Reopened";
        grievance.resolutionCompletedAt = null;

        // Start a fresh resolution SLA for the reopened grievance.
        const rules = SLA_RULES[grievance.assignedLevel];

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
    getOfficerGrievances,
    reopenGrievance
};
