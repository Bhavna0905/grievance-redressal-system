
const mongoose = require("mongoose");
const crypto = require("crypto");

// Internal note schema
const internalNoteSchema = new mongoose.Schema({
    message: {
        type: String,
        required: true,
        trim: true
    },
    addedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Status history schema
const statusHistorySchema = new mongoose.Schema({
    fromStatus: {
        type: String,
        default: null
    },
    toStatus: {
        type: String,
        required: true
    },
    changedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    remarks: {
        type: String,
        default: ""
    },
    changedAt: {
        type: Date,
        default: Date.now
    }
});

const grievanceSchema = new mongoose.Schema(
    {
        trackingId: {
            type: String,
            unique: true,
            index: true
        },

        title: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            required: true,
            trim: true
        },

        // Categories based on contractor grievances
        category: {
            type: String,
            required: true,
            enum: [
                "Payment Delay",
                "RFI/Inspection Delay",
                "Drawing Approval Delay",
                "Land/Site Hindrance",
                "Utility Shifting",
                "Extension of Time",
                "Other"
            ]
        },

        packageName: {
            type: String,
            trim: true,
            default: ""
        },

        claimAmount: {
            type: Number,
            min: 0,
            default: null
        },

        relatedReference: {
            type: String,
            trim: true,
            default: ""
        },

        priority: {
            type: String,
            enum: ["Low", "Medium", "High"],
            default: "Medium"
        },

        // Complete grievance workflow
        status: {
            type: String,
            enum: [
                "Submitted",
                "Acknowledged",
                "Under Review",
                "Awaiting Contractor",
                "Resolved",
                "Closed",
                "Reopened"
            ],
            default: "Submitted"
        },

        submittedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        assignedLevel: {
            type: String,
            enum: ["L1", "L2", "L3"],
            default: null
        },

        attachments: [{
            type: String
        }],

        resolutionRemarks: {
            type: String,
            default: ""
        },

        // Only officers/admin should access these notes
        internalNotes: [internalNoteSchema],

        // Record every status change
        statusHistory: [statusHistorySchema]
    },
    {
        timestamps: true
    }
);

// Automatically generate tracking ID
grievanceSchema.pre("validate", function () {
    if (!this.trackingId) {
        this.trackingId =
            "GRV-" + crypto.randomBytes(4).toString("hex").toUpperCase();
    }
});

module.exports = mongoose.model("Grievance", grievanceSchema);
