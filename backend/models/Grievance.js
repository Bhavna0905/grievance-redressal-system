
const mongoose = require("mongoose");
const crypto = require("crypto");

// Internal notes: visible only to officers and admins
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

// Status history and audit trail
const statusHistorySchema = new mongoose.Schema({
    fromStatus: { type: String, default: null },
    toStatus: { type: String, required: true },
    changedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    remarks: { type: String, default: "" },
    changedAt: { type: Date, default: Date.now }
});

// SLA pause/resume history
const slaPauseHistorySchema = new mongoose.Schema({
    pausedAt: { type: Date, required: true },
    resumedAt: { type: Date, default: null },
    durationMs: { type: Number, default: 0 }
});

// Escalation history
const escalationHistorySchema = new mongoose.Schema({
    fromLevel: {
        type: String,
        enum: ["L1", "L2", "L3"],
        required: true
    },
    toLevel: {
        type: String,
        enum: ["L1", "L2", "L3"],
        required: true
    },
    previousOfficer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    newOfficer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    escalatedAt: { type: Date, default: Date.now },
    reason: { type: String, default: "SLA deadline breached" }
});

const grievanceSchema = new mongoose.Schema(
    {
        trackingId: {
            type: String,
            unique: true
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

        status: {
            type: String,
            enum: [
                "Submitted",
                "Acknowledged",
                "Under Review",
                "Awaiting Contractor",
                "Resolved",
                "Closed",
                "Reopened",
                "Breached"
            ],
            default: "Submitted"
        },

        submittedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        // Test-clock submission timestamp
        submittedAt: {
            type: Date,
            default: Date.now
        },

        // Reference to an earlier similar grievance, if linked
        duplicateOf: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Grievance",
            default: null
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


        // Officer routing snapshot captured at grievance submission
        // Existing grievances retain their original routing.
        routingSnapshot: {
            l1Officer: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                default: null
            },
            l2Officer: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                default: null
            },
            l3Officer: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                default: null
            }
        },


        attachments: [{
            type: String
        }],

        resolutionRemarks: {
            type: String,
            default: ""
        },

        internalNotes: [internalNoteSchema],

        internalAttachments: [{
            type: String
        }],

        statusHistory: [statusHistorySchema],

        slaStartedAt: {
            type: Date,
            default: null
        },

        acknowledgementDeadline: {
            type: Date,
            default: null
        },

        resolutionDeadline: {
            type: Date,
            default: null
        },

        acknowledgementCompletedAt: {
            type: Date,
            default: null
        },

        resolutionCompletedAt: {
            type: Date,
            default: null
        },

        slaPausedAt: {
            type: Date,
            default: null
        },

        totalPausedDurationMs: {
            type: Number,
            default: 0,
            min: 0
        },

        isSlaPaused: {
            type: Boolean,
            default: false
        },

        slaPauseHistory: [slaPauseHistorySchema],

        escalationCount: {
            type: Number,
            default: 0
        },

        lastEscalatedAt: {
            type: Date,
            default: null
        },

        escalationHistory: [escalationHistorySchema],

        lastEscalatedDeadline: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Generate unique tracking ID
grievanceSchema.pre("validate", function () {
    if (!this.trackingId) {
        this.trackingId =
            "GRV-" + crypto.randomBytes(4).toString("hex").toUpperCase();
    }
});

module.exports = mongoose.model("Grievance", grievanceSchema);
