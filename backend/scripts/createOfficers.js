
const dotenv = require("dotenv");
dotenv.config();

const connectDB = require("../config/db");
const User = require("../models/User");

const officers = [
    {
        name: "L1 Officer",
        email: "l1@grievance.com",
        password: "Officer@123",
        role: "officer",
        officerLevel: "L1"
    },
    {
        name: "L2 Officer",
        email: "l2@grievance.com",
        password: "Officer@123",
        role: "officer",
        officerLevel: "L2"
    },
    {
        name: "L3 Officer",
        email: "l3@grievance.com",
        password: "Officer@123",
        role: "officer",
        officerLevel: "L3"
    }
];

const createOfficers = async () => {
    try {
        await connectDB();

        for (const officerData of officers) {
            const existingOfficer = await User.findOne({
                email: officerData.email
            });

            if (existingOfficer) {
                console.log(`${officerData.officerLevel} already exists.`);
                continue;
            }

            await User.create(officerData);

            console.log(
                `${officerData.officerLevel} officer created successfully.`
            );
        }

        console.log("Officer setup completed.");
        process.exit(0);

    } catch (error) {
        console.error("Officer creation failed:", error.message);
        process.exit(1);
    }
};

createOfficers();
