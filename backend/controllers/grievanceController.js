
const Grievance = require("../models/Grievance");
const User = require("../models/User");

const contractorGrievanceFields = "-internalNotes -__v";

// 1. Submit grievance
const submitGrievance = async (req, res) => {
    try {
        const {
            title, description, category, priority,
            attachments, packageName, claimAmount, relatedReference
        } = req.body;

        if (!title || !description || !category) {
            return res.status(400).json({
                success: false,
                message: "Title, description and category are required"
            });
        }

        const grievance = await Grievance.create({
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

        if (!officer || officer.role !== "officer" ||
            !officer.isActive || !officer.officerLevel) {
            return res.status(400).json({
                success: false,
                message: "Invalid or inactive officer"
            });
        }

        const previousStatus = grievance.status;

        grievance.assignedTo = officer._id;
        grievance.assignedLevel = officer.officerLevel;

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

// 5. Status transitions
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

        const allowed = allowedTransitions[grievance.status] || [];

        if (!allowed.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot change status from ${grievance.status} to ${status}`
            });
        }

        const previousStatus = grievance.status;
        grievance.status = status;

        if (status === "Resolved") {
            grievance.resolutionRemarks = remarks || "";
        }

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

        const previousStatus = grievance.status;

        grievance.status = "Reopened";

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
