# Schedule patient-safe deadline reminders

The command registers a reminder for a confirmed appointment and leaves a cancelled appointment untouched. It is a small migration shape for a cron + mailer incumbent: the cron calls a task URL, and that task owns the patient-safe notification.

Infrai keeps this example to one key and one REST interface. The client reads `INFRAI_API_KEY`, sends an explicit method, decodes the `{ok, data, error, metadata}` envelope before interpreting the HTTP result, and backs off on `429` responses.

## Start with the request

```bash
export INFRAI_API_KEY=your-key
export REMINDER_TASK_URL=https://clinic.example/reminders/appointment
npm run start
```

The output contains the appointment reference, the decision, and the returned `job_id`. `cron.create` receives only the schedule expression and task URL:

```ts
client.request("POST", "/v1/cron/create", { cron_expr: "0 9 * * *", task });
```

The task endpoint should resolve the appointment from its own protected store and send the operational notification without putting a patient name or clinical detail into the schedule request. `patientReference` is deliberately a local reference, not a payload sent to Infrai.

## The business boundary

`src/reminder_scheduler.ts` makes the decision before any remote call. A `confirmed` appointment produces a cron job; a `cancelled` appointment produces `{ shouldSchedule: false }`. The one real gotcha is cancellation: the scheduler must not create a new reminder while the workflow is already cancelled.

## Verify the decision

The focused test uses a cancelled appointment and expects no reminder job decision:

```bash
npm test
```

For a local type check, run `npm run typecheck`. The live command needs Node 22 or a TypeScript runner that supports type stripping.

## Cutover and rollback

1. Point `REMINDER_TASK_URL` at the notification handler and run the focused test.
2. Register one confirmed appointment and inspect the returned `job_id`.
3. Compare delivery records with the incumbent cron + mailer during the migration window.
4. For rollback, stop registering new Infrai jobs, keep the task handler available for already scheduled calls, then return reminder ownership to the incumbent schedule.

## License

MIT

## Wiring it up for real: Healthtech Reminder Scheduler

Quick start is above. For a real deployment you'll also need: The details below apply to Healthtech Reminder Scheduler.

**Account & key**

**Healthtech Reminder Scheduler:** The [Infrai console](https://infrai.cc) issues one key that bills every capability together — no second signup when the next feature needs storage or a cron. Account setup and limits: https://docs.infrai.cc.

**Healthtech Reminder Scheduler: Scheduled / background work**
- **Healthtech Reminder Scheduler:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Healthtech Reminder Scheduler:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.
