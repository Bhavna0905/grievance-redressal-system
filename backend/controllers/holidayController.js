
const Holiday = require("../models/Holiday");

// Get all holidays
const getHolidays = async (req, res) => {
    try {
        const holidays = await Holiday.find().sort({ date: 1 });

        res.status(200).json({
            success: true,
            count: holidays.length,
            holidays
        });
    } catch (error) {
        console.error("Get holidays error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to fetch holidays"
        });
    }
};

// Add a holiday
const addHoliday = async (req, res) => {
    try {
        const { name, date, description } = req.body;

        if (!name || !date || Number.isNaN(Date.parse(date))) {
            return res.status(400).json({
                success: false,
                message: "Valid holiday name and date are required"
            });
        }

        const holidayDate = new Date(date);

        const startOfDay = new Date(holidayDate);
        startOfDay.setUTCHours(0, 0, 0, 0);

        const endOfDay = new Date(holidayDate);
        endOfDay.setUTCHours(23, 59, 59, 999);

        const existingHoliday = await Holiday.findOne({
            date: { $gte: startOfDay, $lte: endOfDay }
        });

        if (existingHoliday) {
            return res.status(409).json({
                success: false,
                message: "A holiday already exists on this date"
            });
        }

        const holiday = await Holiday.create({
            name,
            date: startOfDay,
            description: description || ""
        });

        res.status(201).json({
            success: true,
            message: "Holiday added successfully",
            holiday
        });
    } catch (error) {
        console.error("Add holiday error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to add holiday"
        });
    }
};

// Activate or deactivate a holiday
const updateHoliday = async (req, res) => {
    try {
        const holiday = await Holiday.findByIdAndUpdate(
            req.params.id,
            { isActive: req.body.isActive },
            { new: true, runValidators: true }
        );

        if (!holiday) {
            return res.status(404).json({
                success: false,
                message: "Holiday not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Holiday updated successfully",
            holiday
        });
    } catch (error) {
        console.error("Update holiday error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to update holiday"
        });
    }
};

module.exports = {
    getHolidays,
    addHoliday,
    updateHoliday
};
