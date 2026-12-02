
const Grievance = require("../models/Grievance");
const User = require("../models/User");
const path = require("path");
const fs = require("fs");

const {
    calculateSLADeadline,
    calculateWorkingMilliseconds,
    addWorkingMilliseconds,
    WORKING_MS_PER_DAY
} = require("../services/slaService");

const { getCurrentTime } = require("../services/testClockService");
const { createNotifications } = require("../services/notificationService");
const Routing = require("../models/Routing");
const { createAuditLog } = require("../services/auditService");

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

// Check similarity between two grievance subjects
const areSubjectsSimilar = (first, second) => {
    const normalize = (text) =>
        text
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, " ")
            .split(/\s+/)
            .filter(word => word.length > 2);

    const wordsA = [...new Set(normalize(first))];
    const wordsB = [...new Set(normalize(second))];

    if (!wordsA.length || !wordsB.length) {
        return false;
    }

    const commonWords = wordsA.filter(word =>
        wordsB.includes(word)
    ).length;

    const similarity =
        commonWords / Math.max(wordsA.length, wordsB.length);

    return similarity >= 0.6;
};

// 1. Submit grievance with duplicate detection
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
            relatedReference,
            duplicateOf
        } = req.body;

        if (!title || !description || !category) {
            return res.status(400).json({
                success: false,
                message: "Title, description and category are required"
            });
        }

        const submittedAt = await getCurrentTime();
        
        // Find routing based on package and category
        const routing = await Routing.findOne({
            packageName: (packageName || "").trim(),
            category
        });

        if (!routing) {
            return res.status(400).json({
                success: false,
                message: "No routing configuration found for this package and category. Please contact admin."
            });
        }

        const thirtyDaysAgo = new Date(
            submittedAt.getTime() - 30 * 24 * 60 * 60 * 1000
        );

        // Contractor chooses to link an earlier grievance
        if (duplicateOf) {
            const earlierGrievance = await Grievance.findOne({
    _id: duplicateOf,
    submittedBy: req.user._id,
    packageName: packageName || "",
    category,
    $or: [
        {
            submittedAt: {
                $gte: thirtyDaysAgo,
                $lte: submittedAt
            }
        },
        {
            submittedAt: { $exists: false },
            createdAt: {
                $gte: thirtyDaysAgo,
                $lte: submittedAt
            }
        }
    ]
});

            if (
                !earlierGrievance ||
                !areSubjectsSimilar(title, earlierGrievance.title)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Selected grievance cannot be linked"
                });
            }
        } else {
            // Find earlier grievances from same contractor,
            // package and category within 30 days
            const earlierGrievances = await Grievance.find({
                        submittedBy: req.user._id,
                        packageName: packageName || "",
                        category,
                        $or: [
                            {
                                submittedAt: {
                                    $gte: thirtyDaysAgo,
                                    $lte: submittedAt
                                }
                            },
                            {
                                submittedAt: { $exists: false },
                                createdAt: {
                                    $gte: thirtyDaysAgo,
                                    $lte: submittedAt
                                }
                            }
                        ]
                    })
                    .select(
                        "trackingId title category packageName submittedAt status"
                    )
                    .sort({ createdAt: -1 });

            const similarGrievances = earlierGrievances.filter(
                grievance =>
                    areSubjectsSimilar(title, grievance.title)
            );

            if (similarGrievances.length > 0) {
                return res.status(200).json({
                    success: true,
                    duplicateFound: true,
                    message:
                        "Similar grievances were found. You can link this grievance to an earlier one.",
                    duplicates: similarGrievances
                });
            }
        }

        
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
    submittedAt,

    // Assign grievance to the L1 officer from routing table
    assignedTo: routing.l1Officer,
    assignedLevel: "L1",

    routingSnapshot: {
    l1Officer: routing.l1Officer,
    l2Officer: routing.l2Officer,
    l3Officer: routing.l3Officer
    },

    duplicateOf: duplicateOf || null,
    status: "Submitted",
    statusHistory: [{
        fromStatus: null,
        toStatus: "Submitted",
        changedBy: req.user._id,
        remarks: duplicateOf
            ? "Grievance submitted and linked to an earlier grievance"
            : "Grievance submitted"
    }]
});


        await setSLADeadlines(
            grievance,
            "L1",
            submittedAt
        );

        await grievance.save();

        await createAuditLog({
    grievance,
    performedBy: req.user._id,
    action: "GRIEVANCE_SUBMITTED",
    field: "status",
    oldValue: null,
    newValue: "Submitted"
});

        await createNotifications({
            grievance,
            recipients: [grievance.submittedBy],
            event: "GRIEVANCE_SUBMITTED",
            subject: `Grievance ${grievance.trackingId} submitted`,
            message: `Your grievance ${grievance.trackingId} has been submitted successfully.`
        });

        return res.status(201).json({
            success: true,
            message: duplicateOf
                ? "Grievance submitted and linked successfully"
                : "Grievance submitted successfully",
            grievance
        });

    } catch (error) {
        console.error("Submit error:", error);

        return res.status(500).json({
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

        return res.status(200).json({
            success: true,
            count: grievances.length,
            grievances
        });

    } catch (error) {
        console.error("Fetch grievances error:", error);

        return res.status(500).json({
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

        return res.status(200).json({
            success: true,
            grievance
        });

    } catch (error) {
        console.error("Tracking error:", error);

        return res.status(500).json({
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
        const previousOfficerId = grievance.assignedTo;

        grievance.assignedTo = officer._id;
        grievance.assignedLevel = officer.officerLevel;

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

        await createAuditLog({
    grievance,
    performedBy: req.user._id,
    action: "OFFICER_ASSIGNED",
    field: "assignedTo",
    oldValue: previousOfficerId,
    newValue: officer._id
});

        return res.status(200).json({
            success: true,
            message: "Grievance assigned successfully",
            grievance
        });

    } catch (error) {
        console.error("Assignment error:", error);

        return res.status(500).json({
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
                message:
                    `Cannot change status from ${grievance.status} to ${status}`
            });
        }

        const previousStatus = grievance.status;
        const now = await getCurrentTime();

        if (status === "Acknowledged") {
            grievance.acknowledgementCompletedAt = now;
        }

        // Pause SLA clocks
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

        // Resume SLA clocks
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

        await createAuditLog({
    grievance,
    performedBy: req.user._id,
    action: "STATUS_CHANGED",
    field: "status",
    oldValue: previousStatus,
    newValue: status
});

        await createNotifications({
            grievance,
            recipients: [
                grievance.submittedBy,
                grievance.assignedTo
            ],
            event: "STATUS_CHANGED",
            subject: `Grievance ${grievance.trackingId} status updated`,
            message: `Grievance status changed from ${previousStatus} to ${status}.${remarks ? ` Remarks: ${remarks}` : ""}`
        });

        return res.status(200).json({
            success: true,
            message: "Grievance status updated successfully",
            grievance
        });

    } catch (error) {
        console.error("Status update error:", error);

        return res.status(500).json({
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
        await createAuditLog({
    grievance,
    performedBy: req.user._id,
    action: "INTERNAL_NOTE_ADDED",
    field: "internalNotes",
    oldValue: null,
    newValue: message.trim()
});

        return res.status(201).json({
            success: true,
            message: "Internal note added successfully"
        });

    } catch (error) {
        console.error("Internal note error:", error);

        return res.status(500).json({
            success: false,
            message: "Error adding internal note"
        });
    }
};

// 8. Securely download an internal attachment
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

// 9. Officer/admin dashboard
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

        return res.status(200).json({
            success: true,
            count: grievances.length,
            grievances
        });

    } catch (error) {
        console.error("Officer dashboard error:", error);

        return res.status(500).json({
            success: false,
            message: "Error fetching officer grievances"
        });
    }
};


// Contractor accepts resolution and closes grievance
const closeGrievance = async (req, res) => {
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

        if (grievance.status !== "Resolved") {
            return res.status(400).json({
                success: false,
                message: "Only resolved grievances can be closed"
            });
        }

        const previousStatus = grievance.status;

        grievance.status = "Closed";

        grievance.statusHistory.push({
            fromStatus: previousStatus,
            toStatus: "Closed",
            changedBy: req.user._id,
            remarks: req.body.remarks || "Resolution accepted by contractor"
        });

        await grievance.save();

        await createAuditLog({
            grievance,
            performedBy: req.user._id,
            action: "GRIEVANCE_CLOSED",
            field: "status",
            oldValue: previousStatus,
            newValue: "Closed"
        });

        await createNotifications({
            grievance,
            recipients: [
                grievance.submittedBy,
                grievance.assignedTo
            ],
            event: "STATUS_CHANGED",
            subject: `Grievance ${grievance.trackingId} closed`,
            message: `Contractor has accepted the resolution for grievance ${grievance.trackingId}.`
        });

        return res.status(200).json({
            success: true,
            message: "Grievance closed successfully",
            grievance: {
                trackingId: grievance.trackingId,
                status: grievance.status,
                statusHistory: grievance.statusHistory
            }
        });

    } catch (error) {
        console.error("Close grievance error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while closing grievance"
        });
    }
};


//  Contractor reopens grievance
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

        // Reopening is allowed only within 10 days of resolution
if (!grievance.resolutionCompletedAt) {
    return res.status(400).json({
        success: false,
        message: "Resolution date is unavailable"
    });
}

const currentTime = await getCurrentTime();

const workingTimeSinceResolution =
    await calculateWorkingMilliseconds(
        grievance.resolutionCompletedAt,
        currentTime
    );

if (workingTimeSinceResolution > 10 * WORKING_MS_PER_DAY) {
    return res.status(400).json({
        success: false,
        message: "The 10-working-day reopening period has expired"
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

        await createAuditLog({
    grievance,
    performedBy: req.user._id,
    action: "GRIEVANCE_REOPENED",
    field: "status",
    oldValue: previousStatus,
    newValue: "Reopened"
});

        await createNotifications({
            grievance,
            recipients: [
                grievance.submittedBy,
                grievance.assignedTo
            ],
            event: "GRIEVANCE_REOPENED",
            subject: `Grievance ${grievance.trackingId} reopened`,
            message: `Grievance ${grievance.trackingId} has been reopened by the contractor.`
        });

        return res.status(200).json({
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

        return res.status(500).json({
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
    closeGrievance,
    reopenGrievance
};
