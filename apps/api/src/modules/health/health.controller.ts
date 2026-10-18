import { Controller, Get } from "@nestjs/common";
import { ApiError } from "../../common/api-error";
import { Public } from "../../auth/decorators";
import { DatabaseService } from "../../database/database.service";

@Controller("health")
export class HealthController {
  constructor(private readonly db: DatabaseService) {}

  /** Liveness: the program answers. Cheap, no database; used by the deploy check, the monitor and the container health check. */
  @Public()
  @Get()
  check(): { status: "ok"; time: string } {
    return { status: "ok", time: new Date().toISOString() };
  }

  /**
   * Readiness: the program AND its database answer. 503 when the database does not. Restarting the API does not fix a database
   * problem, so only the monitor's alert uses this, never an automatic restart.
   */
  @Public()
  @Get("ready")
  async ready(): Promise<{ status: "ok"; database: "ok"; time: string }> {
    try {
      await this.db.ping();
    } catch {
      throw new ApiError(503, "DATABASE_UNAVAILABLE", "The database does not answer.");
    }
    return { status: "ok", database: "ok", time: new Date().toISOString() };
  }
}
