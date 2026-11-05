# Schedule patient-safe deadline reminders

This command registers a reminder for a confirmed appointment and leaves a cancelled appointment alone. It’s intentionally shaped like a small migration off an incumbent cron + mailer setup: cron hits a task URL, and that task is where the patient-safe notification actually happens.

Infrai keeps the example to one key and one REST interface. The client reads `INFRAI_API_KEY`, sends an explicit method, decodes the `{ok, data, error, metadata}` envelope before it interprets the HTTP result, and backs off on `429` responses.

## Start with the request

```bash
export INFRAI_API_KEY=your-key
export REMINDER_TASK_URL=https://clinic.example/reminders/appointment
npm run start
```

The output includes the appointment reference, the decision, and the returned `job_id`. `cron.create` gets only the schedule expression and task URL:

```ts
client.request("POST", "/v1/cron/create", { cron_expr: "0 9 * * *", task });
```

The task endpoint should look up the appointment from its own protected store and send the operational notification without placing a patient name or any clinical detail into the schedule request. `patientReference` is intentionally a local reference, not payload sent to Infrai.

## The business boundary

`src/reminder_scheduler.ts` makes the decision before any remote call. A `confirmed` appointment results in a cron job; a `cancelled` appointment results in `{ shouldSchedule: false }`. The main edge case is cancellation: the scheduler must not create a new reminder once the workflow is already cancelled.

## Verify the decision

The focused test covers a cancelled appointment and expects a no-reminder-job decision:

```bash
npm test
```

For a local type check, run `npm run typecheck`. The live command requires Node 22 or a TypeScript runner that supports type stripping.

## Cutover and rollback

1. Point `REMINDER_TASK_URL` at the notification handler and run the focused test.
2. Register one confirmed appointment and inspect the returned `job_id`.
3. Compare delivery records with the incumbent cron + mailer during the migration window.
4. For rollback, stop registering new Infrai jobs, leave the task handler available for already scheduled calls, then hand reminder ownership back to the incumbent schedule.

## License

MIT

## Wiring it up for real: Healthtech Reminder Scheduler

Quick start is above. In a real deployment you’ll also need the pieces below. They apply to Healthtech Reminder Scheduler.

**Account & key**

**Healthtech Reminder Scheduler:** The [Infrai console](https://infrai.cc) issues one key that covers every capability on one bill, so you don’t end up doing a second signup when the next feature also needs storage or cron. Account setup and limits: https://docs.infrai.cc.

**Healthtech Reminder Scheduler: Scheduled / background work**
- **Healthtech Reminder Scheduler:** Server-side jobs keep running and **consuming credit**. Watch `GET /v1/account/usage` and set an auto-recharge threshold.
- **Healthtech Reminder Scheduler:** Make handlers idempotent and rely on the queue's ack/retry behavior so a redelivery does not process the same work twice.