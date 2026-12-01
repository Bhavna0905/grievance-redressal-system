const Grievance = require("../models/Grievance");
const User = require("../models/User");

const {
    calculateWorkingMilliseconds,
    WORKING_MS_PER_DAY
} = require("../services/slaService");

const { getCurrentTime } = require("../services/testClockService");

const CLOSED_STATUSES = ["Resolved", "Closed"];
const DAY_MS = WORKING_MS_PER_DAY;

// Convert elapsed working time into working-day units.
const getWorkingDays = (milliseconds) => {
    return Math.max(0, milliseconds) / DAY_MS;
};

const getAgeingBucket = (workingDays) => {
    if (workingDays <= 7) return "0-7";
    if (workingDays <= 15) return "8-15";
    if (workingDays <= 30) return "16-30";
    return "over-30";
};

const getOfficerId = (value) => {
    if (!value) return null;
    return value._id ? value._id.toString() : value.toString();
};

const getAdminDashboard = async (req, res) => {
    try {
        const now = await getCurrentTime();

        const [grievances, officers] = await Promise.all([
            Grievance.find({})
                .select(
                    "trackingId category status assignedLevel assignedTo submittedAt resolutionCompletedAt totalPausedDurationMs slaPausedAt isSlaPaused escalationHistory"
                )
                .lean(),
            User.find({ role: "officer" })
                .select("name email officerLevel isActive")
                .sort({ officerLevel: 1, name: 1 })
                .lean()
        ]);

        const openGrievances = grievances.filter(
            grievance => !CLOSED_STATUSES.includes(grievance.status)
        );

        // Open grievances grouped by assigned level and category.
        const openByLevelAndCategory = {};

        for (const grievance of openGrievances) {
            const level = grievance.assignedLevel || "Unassigned";
            const category = grievance.category || "Other";

            if (!openByLevelAndCategory[level]) {
                openByLevelAndCategory[level] = {};
            }

            openByLevelAndCategory[level][category] =
                (openByLevelAndCategory[level][category] || 0) + 1;
        }

        // Ageing is measured in working days, excluding time paused
        // while the grievance was awaiting the contractor.
        const ageingBuckets = {
            "0-7": 0,
            "8-15": 0,
            "16-30": 0,
            "over-30": 0
        };

        for (const grievance of openGrievances) {
            if (!grievance.submittedAt) continue;

            let elapsedWorkingMs = await calculateWorkingMilliseconds(
                grievance.submittedAt,
                now
            );

            const pausedMs = Number(
                grievance.totalPausedDurationMs || 0
            );

            if (pausedMs > 0) {
                elapsedWorkingMs = Math.max(
                    0,
                    elapsedWorkingMs - pausedMs
                );
            }

            if (grievance.isSlaPaused && grievance.slaPausedAt) {
                const currentPauseMs =
                    await calculateWorkingMilliseconds(
                        grievance.slaPausedAt,
                        now
                    );

                elapsedWorkingMs = Math.max(
                    0,
                    elapsedWorkingMs - currentPauseMs
                );
            }

            const workingDays = getWorkingDays(elapsedWorkingMs);
            const bucket = getAgeingBucket(workingDays);

            ageingBuckets[bucket] += 1;
        }

        // Officer breach rate:
        // A grievance is counted for officers who handled it at a level.
        // A level hand-off records a breach against the previous officer;
        // a final L3 Breached status is counted against the current officer.
        const officerStats = new Map();

        for (const officer of officers) {
            officerStats.set(officer._id.toString(), {
                officerId: officer._id,
                name: officer.name,
                email: officer.email,
                level: officer.officerLevel,
                totalHandled: 0,
                breached: 0,
                breachRate: 0
            });
        }

        for (const grievance of grievances) {
            const involvedOfficerIds = new Set();
            const breachedOfficerIds = new Set();

            for (const escalation of grievance.escalationHistory || []) {
                const previousId = getOfficerId(
                    escalation.previousOfficer
                );

                if (previousId) {
                    involvedOfficerIds.add(previousId);
                    breachedOfficerIds.add(previousId);
                }

                const newId = getOfficerId(escalation.newOfficer);
                if (newId) involvedOfficerIds.add(newId);
            }

            const currentOfficerId = getOfficerId(grievance.assignedTo);

            if (currentOfficerId) {
                involvedOfficerIds.add(currentOfficerId);

                if (grievance.status === "Breached") {
                    breachedOfficerIds.add(currentOfficerId);
                }
            }

            for (const officerId of involvedOfficerIds) {
                const stats = officerStats.get(officerId);
                if (!stats) continue;

                stats.totalHandled += 1;

                if (breachedOfficerIds.has(officerId)) {
                    stats.breached += 1;
                }
            }
        }

        const breachRatePerOfficer = Array.from(
            officerStats.values()
        ).map(stats => ({
            ...stats,
            breachRate: stats.totalHandled > 0
                ? Number(
                    ((stats.breached / stats.totalHandled) * 100).toFixed(2)
                )
                : 0
        }));

        // Average resolution time uses resolved/closed grievances only.
        // Paused working time is excluded.
        const resolvedGrievances = grievances.filter(
            grievance =>
                grievance.resolutionCompletedAt &&
                grievance.submittedAt
        );

        let totalResolutionWorkingDays = 0;
        let resolutionSamples = 0;

        for (const grievance of resolvedGrievances) {
            let resolutionWorkingMs =
                await calculateWorkingMilliseconds(
                    grievance.submittedAt,
                    grievance.resolutionCompletedAt
                );

            resolutionWorkingMs = Math.max(
                0,
                resolutionWorkingMs -
                    Number(grievance.totalPausedDurationMs || 0)
            );

            totalResolutionWorkingDays +=
                getWorkingDays(resolutionWorkingMs);

            resolutionSamples += 1;
        }

        const averageResolutionTimeWorkingDays =
            resolutionSamples > 0
                ? Number(
                    (
                        totalResolutionWorkingDays /
                        resolutionSamples
                    ).toFixed(2)
                )
                : 0;

        return res.status(200).json({
            success: true,
            generatedAt: now,
            summary: {
                totalGrievances: grievances.length,
                openGrievances: openGrievances.length,
                resolvedOrClosedGrievances: grievances.filter(
                    grievance =>
                        CLOSED_STATUSES.includes(grievance.status)
                ).length,
                breachedGrievances: grievances.filter(
                    grievance => grievance.status === "Breached"
                ).length,
                averageResolutionTimeWorkingDays,
                resolvedGrievanceSamples: resolutionSamples
            },
            openByLevelAndCategory,
            ageingBuckets,
            breachRatePerOfficer
        });
    } catch (error) {
        console.error("Admin dashboard analytics error:", error);

        return res.status(500).json({
            success: false,
            message: "Error generating dashboard analytics"
        });
    }
};

module.exports = {
    getAdminDashboard
};
