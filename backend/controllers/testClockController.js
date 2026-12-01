
const {
    getClockStatus,
    enableTestClock,
    setTestClock,
    disableTestClock
} = require("../services/testClockService");

// Only available in development mode
const checkDevelopmentMode = (res) => {
    if (process.env.NODE_ENV === "production") {
        res.status(403).json({
            success: false,
            message: "Test clock is available only in development mode"
        });
        return false;
    }

    return true;
};

// Get clock status
const getTestClock = async (req, res) => {
    try {
        if (!checkDevelopmentMode(res)) return;

        const clock = await getClockStatus();

        res.json({
            success: true,
            clock
        });
    } catch (error) {
        console.error("Get test clock error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to fetch test clock"
        });
    }
};

// Enable or set simulated time
const updateTestClock = async (req, res) => {
    try {
        if (!checkDevelopmentMode(res)) return;

        const { currentTime } = req.body;

        if (!currentTime || Number.isNaN(Date.parse(currentTime))) {
            return res.status(400).json({
                success: false,
                message: "A valid currentTime is required"
            });
        }

        const existing = await getClockStatus();

        const clock = existing.isEnabled
            ? await setTestClock(currentTime, req.user._id)
            : await enableTestClock(currentTime, req.user._id);

        res.json({
            success: true,
            message: "Test clock updated successfully",
            clock
        });
    } catch (error) {
        console.error("Update test clock error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to update test clock"
        });
    }
};

// Disable simulated time
const stopTestClock = async (req, res) => {
    try {
        if (!checkDevelopmentMode(res)) return;

        await disableTestClock();

        res.json({
            success: true,
            message: "Test clock disabled. Real system time is active."
        });
    } catch (error) {
        console.error("Disable test clock error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to disable test clock"
        });
    }
};

module.exports = {
    getTestClock,
    updateTestClock,
    stopTestClock
};
