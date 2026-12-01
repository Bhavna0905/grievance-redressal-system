
require("dotenv").config();

const connectDB = require("../config/db");
const Holiday = require("../models/Holiday");
const {
    calculateSLADeadline
} = require("../services/slaService");

const formatIST = (date) => {
    return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "full",
        timeStyle: "short"
    }).format(date);
};

const runTest = async () => {
    try {
        await connectDB();

        // Test holiday: Monday, 7 December 2026
        const holidayDate = new Date("2026-12-07T00:00:00+05:30");

        await Holiday.findOneAndUpdate(
            { date: holidayDate },
            {
                $set: {
                    name: "SLA Test Holiday",
                    date: holidayDate,
                    isActive: true
                }
            },
            { upsert: true, new: true }
        );

        const tests = [
            {
                name: "Second Saturday exclusion",
                submittedAt: "2026-12-11T17:00:00+05:30",
                expected: "2026-12-15T18:00:00+05:30"
            },
            {
                name: "Submission after 6 PM",
                submittedAt: "2026-12-04T18:30:00+05:30",
                expected: "2026-12-09T18:00:00+05:30"
            }
        ];

        let passed = 0;

        for (const test of tests) {
            const submittedAt = new Date(test.submittedAt);

            const actual = await calculateSLADeadline(
                submittedAt,
                2
            );

            const expected = new Date(test.expected);

            console.log("\n------------------------------");
            console.log("TEST:", test.name);
            console.log("Submission:", formatIST(submittedAt));
            console.log("Expected:", formatIST(expected));
            console.log("Actual:", formatIST(actual));

            if (actual.getTime() === expected.getTime()) {
                console.log("RESULT: PASS");
                passed++;
            } else {
                console.log("RESULT: FAIL");
            }
        }

        console.log("\n------------------------------");
        console.log(`TOTAL: ${passed}/${tests.length} tests passed`);

        process.exit(0);
    } catch (error) {
        console.error("Test failed:", error);
        process.exit(1);
    }
};

runTest();
