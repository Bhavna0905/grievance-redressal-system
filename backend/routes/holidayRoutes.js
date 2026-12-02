
const express = require("express");
const router = express.Router();

const {
    getHolidays,
    addHoliday,
    updateHoliday
} = require("../controllers/holidayController");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

router.use(protect, authorize("admin"));

router.get("/", getHolidays);
router.post("/", addHoliday);
router.patch("/:id", updateHoliday);

module.exports = router;
