
const Grievance = require("../models/Grievance");
const User = require("../models/User");

const {
    calculateSLADeadline,
    calculateWorkingMilliseconds,
    WORKING_MS_PER_DAY
} = require("./slaService");

const { getCurrentTime } = require("./testClockService");
const { createNotifications } = require("./notificationService");
const { createAuditLog } = require("./auditService");

const SLA_RULES = {
    L1: { acknowledgementDays: 2, resolutionDays: 7 },
    L2: { acknowledgementDays: 5, resolutionDays: 5 },
    L3: { acknowledgementDays: 5, resolutionDays: 5 }
};

const ACTIVE_STATUSES = [
    "Submitted",
    "Acknowledged",
    "Under Review",
    "Reopened"
];

const findOfficer = async (level) => {
    return User.findOne({
        role: "officer",
        officerLevel: level,
        isActive: true
    }).sort({ createdAt: 1 });
};

const getCurrentDeadline = (grievance) => {
    if (
        grievance.status === "Submitted" &&
        !grievance.acknowledgementCompletedAt
    ) {
        return grievance.acknowledgementDeadline;
    }

    return grievance.resolutionDeadline;
};

// Add outbox notifications without undoing a successful escalation
const notifyEscalation = async ({
    grievance,
    recipients,
    event,
    subject,
    message
}) => {
    try {
        await createNotifications({
            grievance,
            recipients,
            event,
            subject,
            message
        });
    } catch (error) {
        console.error(
            `Notification creation failed for ${grievance.trackingId}:`,
            error
        );
    }
};

// Add audit logs without undoing a successful escalation
const logEscalationAudit = async ({
    grievance,
    performedBy,
    action,
    field,
    oldValue,
    newValue
}) => {
    try {
        await createAuditLog({
            grievance,
            performedBy,
            action,
            field,
            oldValue,
            newValue
        });
    } catch (error) {
        console.error(
            `Audit logging failed for ${grievance.trackingId}:`,
            error
        );
    }
};

const escalateGrievance = async (grievance, deadline, now) => {
    const currentLevel = grievance.assignedLevel;

    const nextLevel = {
        L1: "L2",
        L2: "L3",
        L3: null
    }[currentLevel];

    // After L3, mark grievance as Breached
    if (!nextLevel) {
        const breached = await Grievance.findOneAndUpdate(
            {
                _id: grievance._id,
                assignedLevel: "L3",
                status: { $in: ACTIVE_STATUSES },
                isSlaPaused: { $ne: true },
                lastEscalatedDeadline: { $ne: deadline },
                [grievance.status === "Submitted" &&
                !grievance.acknowledgementCompletedAt
                    ? "acknowledgementDeadline"
                    : "resolutionDeadline"]: deadline
            },
            {
                $set: {
                    status: "Breached",
                    lastEscalatedAt: now,
                    lastEscalatedDeadline: deadline
                },
                $push: {
                    statusHistory: {
                        fromStatus: grievance.status,
                        toStatus: "Breached",
                        changedBy: grievance.assignedTo,
                        remarks: "SLA breached after Level 3"
                    }
                }
            },
            { new: true, runValidators: true }
        );

        if (breached) {
            await logEscalationAudit({
                grievance: breached,
                performedBy: breached.assignedTo,
                action: "SLA_BREACHED",
                field: "status",
                oldValue: grievance.status,
                newValue: "Breached"
            });

            await notifyEscalation({
                grievance: breached,
                recipients: [
                    breached.submittedBy,
                    breached.assignedTo
                ],
                event: "SLA_BREACHED",
                subject: `Grievance ${breached.trackingId} SLA breached`,
                message: `Grievance ${breached.trackingId} has breached its SLA after reaching Level 3.`
            });

            console.log(
                `${grievance.trackingId}: Marked as Breached`
            );

            return true;
        }

        return false;
    }

    let nextOfficer;

    const snapshotKey = `${nextLevel.toLowerCase()}Officer`;
    const snapshotOfficerId = grievance.routingSnapshot?.[snapshotKey];

    if (snapshotOfficerId) {
        // Use the officer saved when this grievance was submitted.
        nextOfficer = await User.findById(snapshotOfficerId);
    } else {
        // Fallback for older grievances created before routing snapshots existed.
        nextOfficer = await findOfficer(nextLevel);
    }

    if (!nextOfficer) {
        console.log(`No active ${nextLevel} officer available.`);
        return false;
    }

    const rules = SLA_RULES[nextLevel];

    const acknowledgementDeadline = await calculateSLADeadline(
        now,
        rules.acknowledgementDays
    );

    const resolutionDeadline = await calculateSLADeadline(
        now,
        rules.resolutionDays
    );

    const previousOfficer = grievance.assignedTo;

    // Atomic update prevents duplicate escalation
    const updatedGrievance = await Grievance.findOneAndUpdate(
        {
            _id: grievance._id,
            assignedLevel: currentLevel,
            assignedTo: previousOfficer,
            status: { $in: ACTIVE_STATUSES },
            isSlaPaused: { $ne: true },
            [grievance.status === "Submitted" &&
            !grievance.acknowledgementCompletedAt
                ? "acknowledgementDeadline"
                : "resolutionDeadline"]: deadline,
            lastEscalatedDeadline: { $ne: deadline }
        },
        {
            $set: {
                assignedTo: nextOfficer._id,
                assignedLevel: nextLevel,
                slaStartedAt: now,
                acknowledgementDeadline,
                resolutionDeadline,
                acknowledgementCompletedAt: null,
                resolutionCompletedAt: null,
                lastEscalatedAt: now,
                lastEscalatedDeadline: deadline
            },
            $inc: {
                escalationCount: 1
            },
            $push: {
                escalationHistory: {
                    fromLevel: currentLevel,
                    toLevel: nextLevel,
                    previousOfficer,
                    newOfficer: nextOfficer._id,
                    escalatedAt: now,
                    reason: "SLA deadline breached"
                },
                statusHistory: {
                    fromStatus: grievance.status,
                    toStatus: grievance.status,
                    changedBy: nextOfficer._id,
                    remarks: `Automatically escalated from ${currentLevel} to ${nextLevel}`
                }
            }
        },
        { new: true, runValidators: true }
    );

    if (!updatedGrievance) {
        return false;
    }

    await logEscalationAudit({
        grievance: updatedGrievance,
        performedBy: nextOfficer._id,
        action: "AUTO_ESCALATED",
        field: "assignedLevel",
        oldValue: currentLevel,
        newValue: nextLevel
    });

    await notifyEscalation({
        grievance: updatedGrievance,
        recipients: [
            updatedGrievance.submittedBy,
            previousOfficer,
            nextOfficer._id
        ],
        event: "ESCALATED",
        subject: `Grievance ${updatedGrievance.trackingId} escalated to ${nextLevel}`,
        message: `Grievance ${updatedGrievance.trackingId} was automatically escalated from ${currentLevel} to ${nextLevel} because its SLA deadline was breached.`
    });

    console.log(
        `${grievance.trackingId}: ${currentLevel} -> ${nextLevel}`
    );

    return true;
};


const autoCloseResolvedGrievances = async (now) => {
    try {
        const resolvedGrievances = await Grievance.find({
            status: "Resolved",
            resolutionCompletedAt: { $ne: null }
        });

        for (const grievance of resolvedGrievances) {
            const workingTimeElapsed =
                await calculateWorkingMilliseconds(
                    grievance.resolutionCompletedAt,
                    now
                );

            if (workingTimeElapsed < 10 * WORKING_MS_PER_DAY) {
                continue;
            }

            // Atomic update prevents duplicate automatic closure
            const closedGrievance = await Grievance.findOneAndUpdate(
                {
                    _id: grievance._id,
                    status: "Resolved",
                    resolutionCompletedAt: grievance.resolutionCompletedAt
                },
                {
                    $set: {
                        status: "Closed"
                    },
                    $push: {
                        statusHistory: {
                            fromStatus: "Resolved",
                            toStatus: "Closed",
                            changedBy: null,
                            changedAt: now,
                            remarks: "Automatically closed after 10 working days without contractor response"
                        }
                    }
                },
                { new: true, runValidators: true }
            );

            if (!closedGrievance) {
                continue;
            }

            await logEscalationAudit({
                grievance: closedGrievance,
                performedBy: null,
                action: "AUTO_CLOSED",
                field: "status",
                oldValue: "Resolved",
                newValue: "Closed"
            });

            await notifyEscalation({
                grievance: closedGrievance,
                recipients: [
                    closedGrievance.submittedBy,
                    closedGrievance.assignedTo
                ].filter(Boolean),
                event: "STATUS_CHANGED",
                subject: `Grievance ${closedGrievance.trackingId} automatically closed`,
                message: `Grievance ${closedGrievance.trackingId} was automatically closed after 10 working days without a contractor response.`
            });

            console.log(
                `${closedGrievance.trackingId}: Automatically closed`
            );
        }
    } catch (error) {
        console.error("Automatic closure check failed:", error);
    }
};


const checkEscalations = async () => {
    try {
        // Use Test Clock instead of actual server time
        const now = await getCurrentTime();

                // Automatically close resolved grievances after 10 working days
        await autoCloseResolvedGrievances(now);

        const grievances = await Grievance.find({
            assignedTo: { $ne: null },
            isSlaPaused: { $ne: true },
            status: { $in: ACTIVE_STATUSES }
        });

        for (const grievance of grievances) {
            const deadline = getCurrentDeadline(grievance);

            if (!deadline || now <= new Date(deadline)) {
                continue;
            }

            await escalateGrievance(grievance, deadline, now);
        }
    } catch (error) {
        console.error("Escalation check failed:", error);
    }
};

module.exports = {
    SLA_RULES,
    findOfficer,
    getCurrentDeadline,
    escalateGrievance,
    autoCloseResolvedGrievances,
    checkEscalations
};
