
const mongoose = require("mongoose");

const testClockSchema = new mongoose.Schema({
    isEnabled: {
        type: Boolean,
        default: false
    },
    currentTime: {
        type: Date,
        default: null
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("TestClock", testClockSchema);
