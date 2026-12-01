
const express = require("express");
const router = express.Router();

const {
    getTestClock,
    updateTestClock,
    stopTestClock
} = require("../controllers/testClockController");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

router.use(protect, authorize("admin"));

router.get("/", getTestClock);
router.put("/", updateTestClock);
router.delete("/", stopTestClock);

module.exports = router;
