
const AuditLog = require("../models/AuditLog");

const getGrievanceAuditLogs = async (req, res) => {
    try {
        const { grievanceId } = req.params;

        const logs = await AuditLog.find({
            trackingId: grievanceId
        })
            .populate("performedBy", "name email role officerLevel")
            .sort({ timestamp: -1 });

        return res.status(200).json({
            success: true,
            count: logs.length,
            auditLogs: logs
        });

    } catch (error) {
        console.error("Audit log fetch error:", error);

        return res.status(500).json({
            success: false,
            message: "Error fetching audit logs"
        });
    }
};

module.exports = {
    getGrievanceAuditLogs
};
