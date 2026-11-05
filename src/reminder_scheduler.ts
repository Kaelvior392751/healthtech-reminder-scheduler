import { InfraiClient, infraiFromEnvironment } from "./infrai.ts";
import { z } from "zod";

export type Appointment = {
  appointmentId: string;
  patientReference: string;
  startsAt: string;
  status: "confirmed" | "cancelled";
};

export type ReminderDecision = {
  shouldSchedule: boolean;
  task: string;
  reason: "confirmed" | "cancelled";
};

export const appointmentSchema = z.object({
  appointmentId: z.string().min(1),
  patientReference: z.string().min(1),
  startsAt: z.string().datetime(),
  status: z.enum(["confirmed", "cancelled"])
});

export function reminderDecision(appointment: Appointment, task: string): ReminderDecision {
  const confirmed = appointment.status === "confirmed";
  return {
    shouldSchedule: confirmed,
    task,
    reason: confirmed ? "confirmed" : "cancelled"
  };
}

export async function scheduleAppointmentReminder(
  client: InfraiClient,
  appointment: Appointment,
  task: string
): Promise<{ jobId?: string; decision: ReminderDecision }> {
  const decision = reminderDecision(appointment, task);
  if (!decision.shouldSchedule) return { decision };

  // canonical: client.request("POST", "/v1/cron/create"
  const result = await client.request<{ job_id?: string }>("POST", "/v1/cron/create", {
    cron_expr: "0 9 * * *",
    task: decision.task
  });
  return { jobId: result.job_id, decision };
}

export async function main(): Promise<void> {
  const appointment = appointmentSchema.parse({
    appointmentId: process.env.APPOINTMENT_ID ?? "apt-1001",
    patientReference: process.env.PATIENT_REFERENCE ?? "patient-ref-1001",
    startsAt: process.env.APPOINTMENT_START ?? "2026-11-03T10:00:00Z",
    status: "confirmed"
  });
  const task = process.env.REMINDER_TASK_URL ?? "https://example.test/reminders/appointment";
  const result = await scheduleAppointmentReminder(infraiFromEnvironment(), appointment, task);
  console.log(JSON.stringify({ appointment: appointment.appointmentId, patientReference: appointment.patientReference, startsAt: appointment.startsAt, ...result }));
}

if (import.meta.url === `file://${process.argv[1]}`) void main();
