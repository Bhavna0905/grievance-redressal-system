
const express = require("express");
const router = express.Router();

const {
    getRoutings,
    saveRouting,
    getOfficers
} = require("../controllers/routingController");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

// Only admin can access routing APIs
router.use(protect);
router.use(authorize("admin"));

router.get("/", getRoutings);
router.get("/officers", getOfficers);
router.post("/", saveRouting);

module.exports = router;
