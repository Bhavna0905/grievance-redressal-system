
const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        grievance: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Grievance",
            required: true
        },

        trackingId: {
            type: String,
            required: true
        },

        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        type: {
            type: String,
            enum: ["email", "in-app"],
            required: true
        },

        subject: {
            type: String,
            required: true
        },

        message: {
            type: String,
            required: true
        },

        event: {
            type: String,
            enum: [
                "GRIEVANCE_SUBMITTED",
                "STATUS_CHANGED",
                "GRIEVANCE_REOPENED",
                "ESCALATED",
                "SLA_BREACHED"
            ],
            required: true
        },

        deliveryStatus: {
            type: String,
            enum: ["Pending", "Sent", "Failed"],
            default: "Pending"
        },

        read: {
            type: Boolean,
            default: false
        },

        sentAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate outbox entries for the same event,
// recipient and notification channel.
notificationSchema.index(
    {
        grievance: 1,
        recipient: 1,
        type: 1,
        event: 1,
        subject: 1
    },
    {
        unique: true
    }
);

module.exports = mongoose.model("Notification", notificationSchema);
