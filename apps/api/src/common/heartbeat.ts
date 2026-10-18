import { writeFile } from "node:fs/promises";

/**
 * The worker has no web address, so its container health check looks at the age of this file instead: the attendance ticker
 * touches it every minute. A worker whose loop hangs stops touching it and is reported unhealthy.
 */
export const HEARTBEAT_FILE = process.env.WORKER_HEARTBEAT_FILE ?? "/tmp/worker-heartbeat";

export async function touchHeartbeat(path = HEARTBEAT_FILE): Promise<void> {
  try {
    await writeFile(path, String(Date.now()));
  } catch {
    // a missing heartbeat is reported by the health check; it must never stop the job
  }
}
