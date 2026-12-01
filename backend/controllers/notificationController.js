const Notification = require("../models/Notification");

// Get notifications for the logged-in user only
const getMyNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({
            recipient: req.user._id
        })
            .populate("grievance", "trackingId title status")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: notifications.length,
            notifications
        });
    } catch (error) {
        console.error("Fetch notifications error:", error);

        return res.status(500).json({
            success: false,
            message: "Error fetching notifications"
        });
    }
};

// Mark one of the logged-in user's notifications as read
const markNotificationRead = async (req, res) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                recipient: req.user._id
            },
            {
                $set: { read: true }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read",
            notification
        });
    } catch (error) {
        console.error("Mark notification read error:", error);

        return res.status(500).json({
            success: false,
            message: "Error updating notification"
        });
    }
};

module.exports = {
    getMyNotifications,
    markNotificationRead
};
