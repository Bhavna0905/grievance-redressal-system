
const mongoose = require("mongoose");
const crypto = require("crypto");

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

        category: {
            type: String,
            required: true,
            enum: [
                "Road",
                "Water",
                "Electricity",
                "Sanitation",
                "Infrastructure",
                "Other"
            ]
        },

        priority: {
            type: String,
            enum: ["Low", "Medium", "High"],
            default: "Medium"
        },

        status: {
            type: String,
            enum: [
                "Pending",
                "In Progress",
                "Resolved",
                "Rejected"
            ],
            default: "Pending"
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

        attachments: [{
            type: String
        }],

        resolutionRemarks: {
            type: String,
            default: ""
        }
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

module.exports = mongoose.model(
    "Grievance",
    grievanceSchema
);
