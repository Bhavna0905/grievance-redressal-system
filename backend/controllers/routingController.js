
const Routing = require("../models/Routing");
const User = require("../models/User");

// Get all routing entries
const getRoutings = async (req, res) => {
    try {
        const routings = await Routing.find()
            .populate("l1Officer", "name email officerLevel")
            .populate("l2Officer", "name email officerLevel")
            .populate("l3Officer", "name email officerLevel")
            .sort({ packageName: 1, category: 1 });

        return res.status(200).json({
            success: true,
            count: routings.length,
            routings
        });
    } catch (error) {
        console.error("Get routings error:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching routing entries"
        });
    }
};

// Create or update routing
const saveRouting = async (req, res) => {
    try {
        const {
            packageName,
            category,
            l1Officer,
            l2Officer,
            l3Officer
        } = req.body;

        if (
            !packageName ||
            !category ||
            !l1Officer ||
            !l2Officer ||
            !l3Officer
        ) {
            return res.status(400).json({
                success: false,
                message: "Package, category and all three officers are required"
            });
        }

        const officerIds = [l1Officer, l2Officer, l3Officer];

        if (new Set(officerIds.map(String)).size !== 3) {
            return res.status(400).json({
                success: false,
                message: "Each level must have a different officer"
            });
        }

        const officers = await User.find({
            _id: { $in: officerIds },
            role: "officer",
            isActive: true
        });

        const validLevels = ["L1", "L2", "L3"];

        if (
            officers.length !== 3 ||
            !validLevels.every(level =>
                officers.some(officer => officer.officerLevel === level)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Select one active officer for each level (L1, L2, L3)"
            });
        }

        const routing = await Routing.findOneAndUpdate(
            {
                packageName: packageName.trim(),
                category
            },
            {
                packageName: packageName.trim(),
                category,
                l1Officer,
                l2Officer,
                l3Officer
            },
            {
                new: true,
                upsert: true,
                runValidators: true
            }
        )
            .populate("l1Officer", "name email officerLevel")
            .populate("l2Officer", "name email officerLevel")
            .populate("l3Officer", "name email officerLevel");

        return res.status(200).json({
            success: true,
            message: "Routing saved successfully",
            routing
        });

    } catch (error) {
        console.error("Save routing error:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while saving routing"
        });
    }
};

// Get active officers for routing configuration
const getOfficers = async (req, res) => {
    try {
        const officers = await User.find({
            role: "officer",
            isActive: true
        }).select("name email officerLevel");

        return res.status(200).json({
            success: true,
            count: officers.length,
            officers
        });

    } catch (error) {
        console.error("Get officers error:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching officers"
        });
    }
};

module.exports = {
    getRoutings,
    saveRouting,
    getOfficers
};
