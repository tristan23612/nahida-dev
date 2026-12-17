import {
  queueDailyRefresh,
  runDailyRefresh,
} from "../src/lib/server/archive/jobs";

export default {
  async scheduled(
    _controller: ScheduledController,
    _env: unknown,
    context: ExecutionContext,
  ) {
    const queued = await queueDailyRefresh("cron");
    if (!queued.started) {
      console.info(
        "Archive refresh skipped: another run holds the operation lock.",
      );
      return;
    }
    context.waitUntil(runDailyRefresh("cron", queued.runId));
  },
};
