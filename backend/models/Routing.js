
const mongoose = require("mongoose");

const routingSchema = new mongoose.Schema(
    {
        packageName: {
            type: String,
            required: true,
            trim: true
        },
        category: {
            type: String,
            required: true,
            enum: [
                "Payment Delay",
                "RFI / Inspection Delay",
                "Drawing Approval Delay",
                "Land / Site Hindrance",
                "Utility Shifting",
                "Extension of Time",
                "Other"
            ]
        },
        l1Officer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        l2Officer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        l3Officer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

// One routing entry for each package and category
routingSchema.index(
    { packageName: 1, category: 1 },
    { unique: true }
);

module.exports = mongoose.model("Routing", routingSchema);
