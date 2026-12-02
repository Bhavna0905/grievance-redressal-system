
const { test } = require("node:test");
const assert = require("node:assert/strict");

const Holiday = require("../models/Holiday");

const {
  isWorkingDay,
  normalizeWorkingTime,
  calculateSLADeadline,
  calculateWorkingMilliseconds,
  addWorkingMilliseconds,
  WORKING_MS_PER_DAY
} = require("../services/slaService");

test("1 working day should equal 8.5 hours", () => {
  assert.equal(WORKING_MS_PER_DAY, 8.5 * 60 * 60 * 1000);
});

test("Sunday should be a non-working day", async (t) => {
  t.mock.method(Holiday, "findOne", () => ({
    lean: async () => null
  }));

  const result = await isWorkingDay(
    new Date("2026-12-06T06:00:00.000Z")
  );

  assert.equal(result, false);
});

test("Second Saturday should be non-working", async (t) => {
  t.mock.method(Holiday, "findOne", () => ({
    lean: async () => null
  }));

  const result = await isWorkingDay(
    new Date("2026-12-12T06:00:00.000Z")
  );

  assert.equal(result, false);
});

test("Fourth Saturday should be non-working", async (t) => {
  t.mock.method(Holiday, "findOne", () => ({
    lean: async () => null
  }));

  const result = await isWorkingDay(
    new Date("2026-12-26T06:00:00.000Z")
  );

  assert.equal(result, false);
});

test("Configured holiday should be excluded", async (t) => {
  t.mock.method(Holiday, "findOne", () => ({
    lean: async () => ({ isActive: true })
  }));

  const result = await isWorkingDay(
    new Date("2026-12-07T06:00:00.000Z")
  );

  assert.equal(result, false);
});

test("After 6 PM submission should normalize to next working day 9:30 AM", async (t) => {
  t.mock.method(Holiday, "findOne", () => ({
    lean: async () => null
  }));

  const result = await normalizeWorkingTime(
    new Date("2026-12-04T13:00:00.000Z")
  );

  assert.equal(
    result.toISOString(),
    "2026-12-05T04:00:00.000Z"
  );
});

test("Working milliseconds should exclude non-working hours", async (t) => {
  t.mock.method(Holiday, "findOne", () => ({
    lean: async () => null
  }));

  const result = await calculateWorkingMilliseconds(
    new Date("2026-12-07T04:00:00.000Z"),
    new Date("2026-12-07T12:30:00.000Z")
  );

  assert.equal(result, WORKING_MS_PER_DAY);
});

test("SLA deadline should move forward by one working day", async (t) => {
  t.mock.method(Holiday, "findOne", () => ({
    lean: async () => null
  }));

  const result = await calculateSLADeadline(
    new Date("2026-12-07T04:00:00.000Z"),
    1
  );

  assert.equal(
    result.toISOString(),
    "2026-12-07T12:30:00.000Z"
  );
});

test("Adding paused working time should extend the deadline", async (t) => {
  t.mock.method(Holiday, "findOne", () => ({
    lean: async () => null
  }));

  const originalDeadline = new Date(
    "2026-12-07T12:00:00.000Z"
  );

  const extendedDeadline = await addWorkingMilliseconds(
    originalDeadline,
    2 * 60 * 60 * 1000
  );

  assert.equal(
    extendedDeadline.toISOString(),
    "2026-12-08T05:30:00.000Z"
  );
});
