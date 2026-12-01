
const Grievance = require("../models/Grievance");
const User = require("../models/User");

const {
    calculateSLADeadline
} = require("./slaService");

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

const escalateGrievance = async (grievance, deadline) => {
    const currentLevel = grievance.assignedLevel;

    const nextLevel = {
        L1: "L2",
        L2: "L3",
        L3: null
    }[currentLevel];

    if (!nextLevel) {
        console.log(
            `Maximum escalation level reached: ${grievance.trackingId}`
        );
        return false;
    }

    const nextOfficer = await findOfficer(nextLevel);

    if (!nextOfficer) {
        console.log(`No active ${nextLevel} officer available.`);
        return false;
    }

    const now = new Date();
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

    // Atomic update: only one scheduler execution can escalate
    // this grievance for this particular breached deadline.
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

    console.log(
        `${grievance.trackingId}: ${currentLevel} -> ${nextLevel}`
    );

    return true;
};

const checkEscalations = async () => {
    try {
        const grievances = await Grievance.find({
            assignedTo: { $ne: null },
            isSlaPaused: { $ne: true },
            status: { $in: ACTIVE_STATUSES }
        });

        for (const grievance of grievances) {
            const deadline = getCurrentDeadline(grievance);

            if (!deadline || new Date() <= new Date(deadline)) {
                continue;
            }

            await escalateGrievance(grievance, deadline);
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
    checkEscalations
};
