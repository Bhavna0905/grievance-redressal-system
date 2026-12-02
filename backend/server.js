const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const helmet = require("helmet");

dotenv.config();

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const holidayRoutes = require("./routes/holidayRoutes");
const grievanceRoutes = require("./routes/grievanceRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const routingRoutes = require("./routes/routingRoutes");
const auditRoutes = require("./routes/auditRoutes");

const {
    protect,
    authorize
} = require("./middleware/authMiddleware");

const {
    checkEscalations
} = require("./services/escalationService");

const testClockRoutes = require("./routes/testClockRoutes");

const app = express();

// Global middleware
app.use(helmet());

app.use(cors({
    origin: [
        "http://localhost:5173",
        "https://grievance-redressal-system-alpha.vercel.app"
    ]
}));

app.use(express.json());

// Health check
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Grievance Redressal API is running!"
    });
});

// API routes
app.use("/api/grievances", grievanceRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin/test-clock", testClockRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin/dashboard", dashboardRoutes);
app.use("/api/admin/routings", routingRoutes);
app.use("/api/admin/audit-logs", auditRoutes);
app.use("/api/admin/holidays", holidayRoutes);

// Profile
app.get("/api/auth/profile", protect, (req, res) => {
    res.json({
        success: true,
        user: {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            role: req.user.role
        }
    });
});

// Admin dashboard
app.get(
    "/api/admin/dashboard/summary",
    protect,
    authorize("admin"),
    (req, res) => {
        res.json({
            success: true,
            message: "Welcome to Admin Dashboard"
        });
    }
);

// Officer dashboard
app.get(
    "/api/officer/dashboard",
    protect,
    authorize("officer"),
    (req, res) => {
        res.json({
            success: true,
            message: "Welcome to Officer Dashboard"
        });
    }
);

// Contractor dashboard
app.get(
    "/api/contractor/dashboard",
    protect,
    authorize("contractor"),
    (req, res) => {
        res.json({
            success: true,
            message: "Welcome to Contractor Dashboard"
        });
    }
);

// Prevent overlapping escalation checks
let escalationCheckRunning = false;

const runEscalationCheck = async () => {
    if (escalationCheckRunning) {
        return;
    }

    escalationCheckRunning = true;

    try {
        await checkEscalations();
    } catch (error) {
        console.error("Scheduler error:", error);
    } finally {
        escalationCheckRunning = false;
    }
};

// Start server
const startServer = async () => {
    try {
        await connectDB();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);

            // Check overdue grievances immediately
            runEscalationCheck();

            // Repeat every 60 seconds
            setInterval(runEscalationCheck, 60 * 1000);

            console.log("SLA escalation scheduler started.");
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
