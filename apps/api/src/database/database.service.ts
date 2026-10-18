import { Inject, Injectable, Logger, type OnModuleDestroy } from "@nestjs/common";
import { Pool, type PoolClient } from "pg";
import { APP_CONFIG, type AppConfig } from "../common/config";

export type Db = PoolClient;

/**
 * All tenant data access goes through here. Every transaction switches to the `app_user` role (no
 * BYPASSRLS) and sets the tenant, so Row-Level Security applies even if the connection itself is a
 * superuser (Architecture 5.2).
 */
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.pool = new Pool({
      connectionString: config.DATABASE_URL,
      max: config.DB_POOL_MAX,
      // Wait for a free connection at most this long, then fail (503 DB_BUSY) instead of queueing without limit.
      connectionTimeoutMillis: config.DB_CONNECT_TIMEOUT_MS,
      // Server-side limits per session: a runaway query or a forgotten open transaction is cancelled by PostgreSQL.
      statement_timeout: config.DB_STATEMENT_TIMEOUT_MS,
      idle_in_transaction_session_timeout: config.DB_IDLE_TX_TIMEOUT_MS,
      application_name: "timekeeper",
    });
    // An error on an idle connection (database restart, network loss) must not crash the process.
    this.pool.on("error", (error) => {
      this.logger.error(`idle database connection failed: ${error.message}`);
    });
  }

  async withTenant<T>(tenantId: string, fn: (db: Db) => Promise<T>): Promise<T> {
    return this.transaction(async (db) => {
      await db.query("SET LOCAL ROLE app_user");
      await db.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
      return fn(db);
    });
  }

  /**
   * For service-wide tables that belong to no tenant (for example the IP block list). Runs as the `platform_admin`
   * role (no BYPASSRLS; it only has the grants those tables give it), never as a tenant session.
   */
  async asPlatform<T>(fn: (db: Db) => Promise<T>): Promise<T> {
    return this.transaction(async (db) => {
      await db.query("SET LOCAL ROLE platform_admin");
      return fn(db);
    });
  }

  /** Does the database answer? (readiness check). Fails when it does not answer within `timeoutMs`. */
  async ping(timeoutMs = 2000): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("database did not answer in time")), timeoutMs);
    });
    try {
      await Promise.race([this.pool.query("SELECT 1"), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Runs `fn` only if no other copy of the program holds the named lock (a PostgreSQL advisory lock), so a periodic job never
   * runs twice at the same moment even when two workers run (a deploy overlap, or a second copy added later). The lock sits on
   * one connection of its own and is released when `fn` ends; if that connection dies the server releases it by itself.
   */
  async tryWithLock<T>(
    name: string,
    fn: () => Promise<T>,
  ): Promise<{ ran: true; value: T } | { ran: false }> {
    const client = await this.pool.connect();
    let broken: Error | undefined;
    const onError = (error: Error): void => {
      broken = error;
    };
    client.on("error", onError);
    try {
      const got = await client.query<{ ok: boolean }>(
        "SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS ok",
        [name],
      );
      if (!got.rows[0]?.ok) return { ran: false };
      try {
        return { ran: true, value: await fn() };
      } finally {
        await client
          .query("SELECT pg_advisory_unlock(hashtextextended($1, 0))", [name])
          .catch((error: Error) => {
            broken = error; // a connection that cannot unlock is discarded, which releases the lock
          });
      }
    } finally {
      client.removeListener("error", onError);
      client.release(broken);
    }
  }

  /** Resolves an organization code to a tenant id before any tenant context exists (login). */
  async resolveTenant(orgCode: string): Promise<string | null> {
    return this.transaction(async (db) => {
      await db.query("SET LOCAL ROLE app_user");
      const { rows } = await db.query<{ id: string | null }>(
        "SELECT resolve_tenant_by_code($1) AS id",
        [orgCode],
      );
      return rows[0]?.id ?? null;
    });
  }

  private async transaction<T>(fn: (db: Db) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    // The pool only watches idle connections; one in use that the server drops (idle-transaction timeout, restart) emits here.
    const onClientError = (error: Error): void => {
      failed = error;
      this.logger.warn(`database connection failed during a request: ${error.message}`);
    };
    let failed: Error | undefined;
    client.on("error", onClientError);
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.removeListener("error", onClientError);
      client.release(failed);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
