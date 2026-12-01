
const Holiday = require("../models/Holiday");

const TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MINUTES = 330;

const WORK_START_MINUTES = 9 * 60 + 30; // 09:30 AM
const WORK_END_MINUTES = 18 * 60;       // 06:00 PM

const WORKING_MINUTES_PER_DAY =
    WORK_END_MINUTES - WORK_START_MINUTES; // 510 minutes

const WORKING_MS_PER_DAY =
    WORKING_MINUTES_PER_DAY * 60 * 1000;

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

const createISTDate = (
    year,
    month,
    day,
    hour = 9,
    minute = 30,
    second = 0,
    millisecond = 0
) => {
    return new Date(
        Date.UTC(
            year,
            month - 1,
            day,
            hour,
            minute,
            second,
            millisecond
        ) - IST_OFFSET_MINUTES * 60 * 1000
    );
};

const getWeekday = (year, month, day) => {
    return new Date(
        Date.UTC(year, month - 1, day)
    ).getUTCDay();
};

const getISTDateKey = (date) => {
    const p = getISTParts(date);

    return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
};

const isWorkingDay = async (date) => {
    const p = getISTParts(date);
    const weekday = getWeekday(p.year, p.month, p.day);

    // Sunday is non-working
    if (weekday === 0) return false;

    // 2nd and 4th Saturdays are non-working
    if (weekday === 6) {
        const weekNumber = Math.ceil(p.day / 7);

        if (weekNumber === 2 || weekNumber === 4) {
            return false;
        }
    }

    const start = createISTDate(
        p.year, p.month, p.day, 0, 0
    );

    const end = createISTDate(
        p.year, p.month, p.day, 23, 59, 59, 999
    );

    const holiday = await Holiday.findOne({
        date: { $gte: start, $lte: end },
        isActive: true
    }).lean();

    return !holiday;
};

const nextCalendarDate = (date) => {
    const p = getISTParts(date);

    return createISTDate(
        p.year,
        p.month,
        p.day + 1,
        9,
        30
    );
};

const getNextWorkingDay = async (date) => {
    let nextDate = nextCalendarDate(date);

    while (!(await isWorkingDay(nextDate))) {
        nextDate = nextCalendarDate(nextDate);
    }

    return nextDate;
};

// Move a timestamp to the next available working instant.
const normalizeWorkingTime = async (date) => {
    let current = new Date(date);

    while (true) {
        const p = getISTParts(current);

        if (!(await isWorkingDay(current))) {
            current = await getNextWorkingDay(current);
            continue;
        }

        const currentMinutes = p.hour * 60 + p.minute;

        if (currentMinutes < WORK_START_MINUTES) {
            return createISTDate(
                p.year, p.month, p.day, 9, 30
            );
        }

        if (currentMinutes >= WORK_END_MINUTES) {
            current = await getNextWorkingDay(current);
            continue;
        }

        return current;
    }
};

// Calculate actual working milliseconds between two timestamps.
const calculateWorkingMilliseconds = async (
    startDate,
    endDate
) => {
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (end <= start) return 0;

    let total = 0;

    const startParts = getISTParts(start);

    let currentDay = createISTDate(
        startParts.year,
        startParts.month,
        startParts.day,
        9,
        30
    );

    while (currentDay < end) {
        if (await isWorkingDay(currentDay)) {
            const p = getISTParts(currentDay);

            const workStart = createISTDate(
                p.year, p.month, p.day, 9, 30
            );

            const workEnd = createISTDate(
                p.year, p.month, p.day, 18, 0
            );

            const overlapStart = Math.max(
                start.getTime(),
                workStart.getTime()
            );

            const overlapEnd = Math.min(
                end.getTime(),
                workEnd.getTime()
            );

            if (overlapEnd > overlapStart) {
                total += overlapEnd - overlapStart;
            }
        }

        currentDay = nextCalendarDate(currentDay);
    }

    return total;
};

// Add working milliseconds to a timestamp.
const addWorkingMilliseconds = async (
    date,
    milliseconds
) => {
    if (milliseconds <= 0) {
        return new Date(date);
    }

    let current = await normalizeWorkingTime(date);
    let remaining = milliseconds;

    while (remaining > 0) {
        const p = getISTParts(current);

        const workEnd = createISTDate(
            p.year, p.month, p.day, 18, 0
        );

        const available =
            workEnd.getTime() - current.getTime();

        if (remaining <= available) {
            return new Date(
                current.getTime() + remaining
            );
        }

        remaining -= available;

        current = await getNextWorkingDay(current);
    }

    return current;
};

// Convert working days into working hours.
// Example: 2 days = 17 working hours.
const addWorkingDays = async (startDate, numberOfDays) => {
    return addWorkingMilliseconds(
        startDate,
        numberOfDays * WORKING_MS_PER_DAY
    );
};

// Calculate deadline using working-hour rules.
const calculateSLADeadline = async (
    submittedAt,
    workingDays
) => {
    const startDate = await normalizeWorkingTime(
        submittedAt
    );

    return addWorkingDays(
        startDate,
        workingDays
    );
};

const getSLAStartDate = normalizeWorkingTime;

module.exports = {
    isWorkingDay,
    getNextWorkingDay,
    getSLAStartDate,
    addWorkingDays,
    calculateSLADeadline,
    calculateWorkingMilliseconds,
    addWorkingMilliseconds,
    normalizeWorkingTime,
    getISTParts,
    getISTDateKey,
    WORKING_MS_PER_DAY
};
