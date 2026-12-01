
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const helmet = require("helmet");

dotenv.config();

// Database connection
const connectDB = require("./config/db");

// Routes
const authRoutes = require("./routes/authRoutes");

// Middleware
const {
    protect,
    authorize
} = require("./middleware/authMiddleware");

const grievanceRoutes = require("./routes/grievanceRoutes");

const app = express();

// Global middleware
app.use(helmet());

app.use(cors({
    origin: "http://localhost:5173"
}));

app.use(express.json());

// Health check route
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Grievance Redressal API is running!"
    });
});

app.use("/api/grievances", grievanceRoutes);

// Authentication routes
app.use("/api/auth", authRoutes);

// Protected user profile route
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

// Admin-only route
app.get(
    "/api/admin/dashboard",
    protect,
    authorize("admin"),
    (req, res) => {
        res.json({
            success: true,
            message: "Welcome to Admin Dashboard"
        });
    }
);

// Officer-only route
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

// Contractor-only route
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


// Start server
const startServer = async () => {
    try {
        await connectDB();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
