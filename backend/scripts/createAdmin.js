
const dotenv = require("dotenv");
dotenv.config();

const connectDB = require("../config/db");
const User = require("../models/User");

const createAdmin = async () => {
    try {
        await connectDB();

        const existingAdmin = await User.findOne({
            role: "admin"
        });

        if (existingAdmin) {
            console.log("An admin account already exists.");
            process.exit(0);
        }

        const admin = await User.create({
            name: "System Admin",
            email: "admin@grievance.com",
            password: "Admin@12345",
            role: "admin",
            officerLevel: null
        });

        console.log("Admin created successfully:", admin.email);
        process.exit(0);

    } catch (error) {
        console.error("Admin creation failed:", error.message);
        process.exit(1);
    }
};

createAdmin();
