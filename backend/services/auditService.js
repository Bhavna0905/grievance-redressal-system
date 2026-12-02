
const AuditLog = require("../models/AuditLog");

const createAuditLog = async ({
  grievance,
  performedBy,
  action,
  field = null,
  oldValue = null,
  newValue = null
}) => {
  if (!grievance || !performedBy || !action) {
    throw new Error("Audit log requires grievance, user and action");
  }

  return AuditLog.create({
    grievance: grievance._id,
    trackingId: grievance.trackingId,
    performedBy,
    action,
    field,
    oldValue,
    newValue,
    timestamp: new Date()
  });
};

module.exports = { createAuditLog };
