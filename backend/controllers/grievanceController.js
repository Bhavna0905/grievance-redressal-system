
const Grievance = require("../models/Grievance");

// 1. Submit a new grievance
const submitGrievance = async (req, res) => {
    try {
        const { title, description, category, priority, attachments } = req.body;

        if (!title || !description || !category) {
            return res.status(400).json({
                success: false,
                message: "Title, description and category are required"
            });
        }

        const grievance = await Grievance.create({
            title,
            description,
            category,
            priority,
            attachments,
            submittedBy: req.user.id
        });

        return res.status(201).json({
            success: true,
            message: "Grievance submitted successfully",
            grievance
        });

    } catch (error) {
        console.error("Submit grievance error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while submitting grievance"
        });
    }
};


// 2. Get grievances submitted by logged-in contractor
const getMyGrievances = async (req, res) => {
    try {
        const grievances = await Grievance.find({
            submittedBy: req.user.id
        }).sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: grievances.length,
            grievances
        });

    } catch (error) {
        console.error("Get grievances error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching grievances"
        });
    }
};


// 3. Get grievance using tracking ID
const getGrievanceByTrackingId = async (req, res) => {
    try {
        const { trackingId } = req.params;

        const grievance = await Grievance.findOne({
            trackingId: trackingId.toUpperCase(),
            submittedBy: req.user.id
        });

        if (!grievance) {
            return res.status(404).json({
                success: false,
                message: "Grievance not found"
            });
        }

        return res.status(200).json({
            success: true,
            grievance
        });

    } catch (error) {
        console.error("Tracking grievance error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while tracking grievance"
        });
    }
};


module.exports = {
    submitGrievance,
    getMyGrievances,
    getGrievanceByTrackingId
};
