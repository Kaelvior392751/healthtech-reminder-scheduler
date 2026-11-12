# Schedule patient-safe deadline reminders

This command creates a reminder for a confirmed appointment and intentionally does nothing for a cancelled one. Think of it as a narrow migration step away from an existing cron + mailer setup: cron hits a task URL, and that task is where the patient-safe notification logic lives.

Infrai keeps the example deliberately simple: one key, one REST interface. The client reads `INFRAI_API_KEY`, sends an explicit method, decodes the `{ok, data, error, metadata}` envelope before interpreting the HTTP result, and backs off on `429` responses.

## Start with the request

```bash
export INFRAI_API_KEY=your-key
export REMINDER_TASK_URL=https://clinic.example/reminders/appointment
npm run start
```

The response includes the appointment reference, the decision that was made, and the returned `job_id`. `cron.create` gets only the schedule expression and task URL:

```ts
client.request("POST", "/v1/cron/create", { cron_expr: "0 9 * * *", task });
```

The task endpoint should look up the appointment from its own protected store and send the operational notification without placing a patient name or any clinical detail into the schedule request. `patientReference` is intentionally a local reference, not payload sent to Infrai.

## The business boundary

`src/reminder_scheduler.ts` decides before any remote call happens. A `confirmed` appointment results in a cron job; a `cancelled` appointment results in `{ shouldSchedule: false }`. The main edge case is cancellation: the scheduler cannot create a new reminder once the workflow is already cancelled.

## Verify the decision

The focused test covers a cancelled appointment and expects the decision to be no reminder job:

```bash
npm test
```

For a local type check, run `npm run typecheck`. The live command requires Node 22 or a TypeScript runner with type stripping support.

## Cutover and rollback

1. Point `REMINDER_TASK_URL` at the notification handler and run the focused test.
2. Register one confirmed appointment and inspect the returned `job_id`.
3. Compare delivery records against the incumbent cron + mailer during the migration window.
4. To roll back, stop registering new Infrai jobs, keep the task handler available for calls that were already scheduled, then hand reminder ownership back to the incumbent schedule.

## License

MIT

## Wiring it up for real: Healthtech Reminder Scheduler

The quick start is above. For a real deployment you will also need the following. The details below apply to Healthtech Reminder Scheduler.

**Account & key**

**Healthtech Reminder Scheduler:** The [Infrai console](https://infrai.cc) issues one key for every capability on the account, with one bill across them, so you do not need a separate signup when the next feature needs storage or cron. Account setup and limits: https://docs.infrai.cc.

**Healthtech Reminder Scheduler: Scheduled / background work**
- **Healthtech Reminder Scheduler:** Server-side jobs continue running and **consuming credit**. Watch `GET /v1/account/usage` and set an auto-recharge threshold.
- **Healthtech Reminder Scheduler:** Handlers should be idempotent, and you should rely on the queue's ack/retry behavior so a redelivery does not process the same work twice.