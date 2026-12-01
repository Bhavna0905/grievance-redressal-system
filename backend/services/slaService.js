
const Holiday = require("../models/Holiday");

const TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MINUTES = 330;

// Get date and time parts in Indian Standard Time
const getISTParts = (date) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23"
    }).formatToParts(new Date(date));

    const result = {};

    parts.forEach((part) => {
        if (part.type !== "literal") {
            result[part.type] = Number(part.value);
        }
    });

    return result;
};

// Create a Date object representing an IST date/time
const createISTDate = (year, month, day, hour = 9, minute = 0) => {
    return new Date(
        Date.UTC(year, month - 1, day, hour, minute) -
        IST_OFFSET_MINUTES * 60 * 1000
    );
};

// Get date key in YYYY-MM-DD format
const getDateKey = (date) => {
    const p = getISTParts(date);

    return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
};

// Get weekday using Indian calendar date
const getWeekday = (year, month, day) => {
    return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
};

// Check if date is a working day
const isWorkingDay = async (date) => {
    const p = getISTParts(date);
    const weekday = getWeekday(p.year, p.month, p.day);

    // Sunday is a holiday
    if (weekday === 0) return false;

    // Skip 2nd and 4th Saturdays
    if (weekday === 6) {
        const weekNumber = Math.ceil(p.day / 7);

        if (weekNumber === 2 || weekNumber === 4) {
            return false;
        }
    }

    const start = createISTDate(p.year, p.month, p.day, 0, 0);
    const end = createISTDate(p.year, p.month, p.day, 23, 59);

    const holiday = await Holiday.findOne({
        date: { $gte: start, $lte: end },
        isActive: true
    }).lean();

    return !holiday;
};

// Move to the next calendar date
const nextCalendarDate = (date) => {
    const p = getISTParts(date);

    return createISTDate(
        p.year,
        p.month,
        p.day + 1,
        9,
        0
    );
};

// Find next working day
const getNextWorkingDay = async (date) => {
    let nextDate = nextCalendarDate(date);

    while (!(await isWorkingDay(nextDate))) {
        nextDate = nextCalendarDate(nextDate);
    }

    return nextDate;
};

// Determine when SLA starts
const getSLAStartDate = async (submittedAt) => {
    const date = new Date(submittedAt);
    const p = getISTParts(date);

    const working = await isWorkingDay(date);

    // Weekend or holiday submission
    if (!working) {
        return await getNextWorkingDay(date);
    }

    // Submission at or after 6 PM
    if (p.hour >= 18) {
        return await getNextWorkingDay(date);
    }

    return date;
};

// Add working days to a date
const addWorkingDays = async (startDate, numberOfDays) => {
    let currentDate = new Date(startDate);
    let daysAdded = 0;

    while (daysAdded < numberOfDays) {
        currentDate = nextCalendarDate(currentDate);

        if (await isWorkingDay(currentDate)) {
            daysAdded++;
        }
    }

    // SLA deadline is 6 PM IST on the final working day
    const p = getISTParts(currentDate);

    return createISTDate(
        p.year,
        p.month,
        p.day,
        18,
        0
    );
};

// Calculate SLA deadline
const calculateSLADeadline = async (submittedAt, workingDays) => {
    const startDate = await getSLAStartDate(submittedAt);

    return await addWorkingDays(startDate, workingDays);
};

module.exports = {
    isWorkingDay,
    getNextWorkingDay,
    getSLAStartDate,
    addWorkingDays,
    calculateSLADeadline,
    getISTParts
};
