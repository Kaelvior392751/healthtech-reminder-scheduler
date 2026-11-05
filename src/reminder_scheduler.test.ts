import assert from "node:assert/strict";
import { reminderDecision } from "./reminder_scheduler.ts";

const appointment = {
  appointmentId: "apt-1",
  patientReference: "patient-ref-1",
  startsAt: "2026-11-03T10:00:00Z",
  status: "cancelled" as const
};

const decision = reminderDecision(appointment, "https://example.test/reminders/appointment");
assert.equal(decision.shouldSchedule, false);
assert.equal(decision.reason, "cancelled");
console.log("cancelled appointments produce no reminder job");
