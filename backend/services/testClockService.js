
const TestClock = require("../models/TestClock");

// Get the current application time.
// Uses simulated time when test clock is enabled.
const getCurrentTime = async () => {
    const clock = await TestClock.findOne().lean();

    if (clock?.isEnabled && clock.currentTime) {
        return new Date(clock.currentTime);
    }

    return new Date();
};

// Enable test clock at a specified date/time.
const enableTestClock = async (date, adminId) => {
    const simulatedTime = new Date(date);

    if (Number.isNaN(simulatedTime.getTime())) {
        throw new Error("Invalid test clock date");
    }

    return TestClock.findOneAndUpdate(
        {},
        {
            $set: {
                isEnabled: true,
                currentTime: simulatedTime,
                updatedBy: adminId
            }
        },
        {
            upsert: true,
            returnDocument: "after",
            runValidators: true
        }
    );
};

// Move test clock to a new date/time.
const setTestClock = async (date, adminId) => {
    const simulatedTime = new Date(date);

    if (Number.isNaN(simulatedTime.getTime())) {
        throw new Error("Invalid test clock date");
    }

    return TestClock.findOneAndUpdate(
        { isEnabled: true },
        {
            $set: {
                currentTime: simulatedTime,
                updatedBy: adminId
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};

// Disable test clock and return to real system time.
const disableTestClock = async () => {
    return TestClock.findOneAndUpdate(
        {},
        {
            $set: {
                isEnabled: false,
                currentTime: null
            }
        },
        {
            returnDocument: "after"
        }
    );
};

// Read current clock configuration.
const getClockStatus = async () => {
    const clock = await TestClock.findOne().lean();

    return {
        isEnabled: clock?.isEnabled || false,
        currentTime: clock?.isEnabled
            ? clock.currentTime
            : new Date()
    };
};

module.exports = {
    getCurrentTime,
    enableTestClock,
    setTestClock,
    disableTestClock,
    getClockStatus
};
