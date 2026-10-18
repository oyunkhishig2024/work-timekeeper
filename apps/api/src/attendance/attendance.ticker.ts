import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { APP_CONFIG, type AppConfig } from "../common/config";
import { touchHeartbeat } from "../common/heartbeat";
import { DatabaseService } from "../database/database.service";
import { AttendanceService } from "./attendance.service";

const TICK_MS = 60_000;

/**
 * Evaluates due days every minute (PRD 6.3: an employee with no arrival becomes NO_SHOW exactly at the cut-off).
 * A tick that is still running is not started again, and a failed tick is only logged: the next one repeats it,
 * because results are derived data.
 */
@Injectable()
export class AttendanceTicker implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger(AttendanceTicker.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private ticks = 0;

  constructor(
    private readonly attendance: AttendanceService,
    private readonly db: DatabaseService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), TICK_MS);
    void this.run();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await touchHeartbeat();
      // Only one worker evaluates at a time; another copy that finds the lock taken simply skips this minute.
      const outcome = await this.db.tryWithLock("tk:attendance-tick", async () => {
        const changed = await this.attendance.tick();
        if (changed > 0) this.log.log(`attendance tick: ${changed} status change(s)`);
        // Once an hour is plenty for a 30-day retention.
        if (this.ticks++ % 60 === 0) {
          const erased = await this.attendance.eraseOldCoordinates();
          if (erased > 0) this.log.log(`erased coordinates of ${erased} event(s)`);
        }
        // Retention deletes (PRD 15.3): once a day, and shortly after the worker starts.
        if (this.ticks % 1440 === 5) {
          const gone = await this.attendance.purgeExpired({
            attendance: this.config.ATTENDANCE_RETENTION_DAYS,
            audit: this.config.AUDIT_RETENTION_DAYS,
          });
          this.log.log(`retention: ${JSON.stringify(gone)}`);
        }
      });
      if (!outcome.ran) this.log.debug("attendance tick skipped: another worker holds the lock");
    } catch (error) {
      this.log.error(
        `attendance tick failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      this.running = false;
    }
  }
}
