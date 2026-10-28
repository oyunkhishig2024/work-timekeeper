import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AttendanceService } from "../../src/attendance/attendance.service";
import { AttendanceTicker } from "../../src/attendance/attendance.ticker";
import { APP_CONFIG } from "../../src/common/config";
import { DatabaseService } from "../../src/database/database.service";
import { hasDb } from "../db/helpers";
import { type Harness, startHarness } from "./harness";

describe.skipIf(!hasDb)("readiness check and the job lock", () => {
  let h: Harness;
  let db: DatabaseService;
  beforeAll(async () => {
    h = await startHarness();
    db = h.app.get(DatabaseService);
  });
  afterAll(async () => {
    await h.close();
  });

  it("/v1/health says the program is alive and /v1/health/ready that the database answers too", async () => {
    const live = await h.http().get("/v1/health");
    expect(live.status).toBe(200);
    expect(live.body.status).toBe("ok");

    const ready = await h.http().get("/v1/health/ready");
    expect(ready.status).toBe(200);
    expect(ready.body).toMatchObject({ status: "ok", database: "ok" });
  });

  it("readiness answers 503 DATABASE_UNAVAILABLE when the database does not answer, liveness stays 200", async () => {
    const original = db.ping.bind(db);
    db.ping = () => Promise.reject(new Error("down"));
    try {
      const ready = await h.http().get("/v1/health/ready");
      expect(ready.status).toBe(503);
      expect(ready.body.code).toBe("DATABASE_UNAVAILABLE");
      expect((await h.http().get("/v1/health")).status).toBe(200);
    } finally {
      db.ping = original;
    }
  });

  it("a named job runs for one caller at a time; the second caller skips and the lock is free afterwards", async () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    let insideStarted!: () => void;
    const inside = new Promise<void>((resolve) => (insideStarted = resolve));

    const first = db.tryWithLock("test-lock-a", async () => {
      insideStarted();
      await hold;
      return "done";
    });
    await inside;

    const second = await db.tryWithLock("test-lock-a", async () => "never");
    expect(second.ran).toBe(false);
    const other = await db.tryWithLock("test-lock-b", async () => "other job");
    expect(other).toEqual({ ran: true, value: "other job" }); // a different name is independent

    release();
    expect(await first).toEqual({ ran: true, value: "done" });
    expect(await db.tryWithLock("test-lock-a", async () => "again")).toEqual({
      ran: true,
      value: "again",
    });
  });

  it("the lock is released when the job throws", async () => {
    await expect(
      db.tryWithLock("test-lock-c", async () => {
        throw new Error("job failed");
      }),
    ).rejects.toThrow("job failed");
    expect((await db.tryWithLock("test-lock-c", async () => 1)).ran).toBe(true);
  });

  it("the attendance ticker skips its minute when another worker holds the job lock", async () => {
    const attendance = h.app.get(AttendanceService);
    let ticks = 0;
    const original = attendance.tick.bind(attendance);
    attendance.tick = async () => {
      ticks++;
      return original();
    };
    const ticker = new AttendanceTicker(attendance, db, h.app.get(APP_CONFIG));
    try {
      let release!: () => void;
      const hold = new Promise<void>((resolve) => (release = resolve));
      let insideStarted!: () => void;
      const inside = new Promise<void>((resolve) => (insideStarted = resolve));
      const otherWorker = db.tryWithLock("tk:attendance-tick", async () => {
        insideStarted();
        await hold;
      });
      await inside;

      await ticker.run();
      expect(ticks).toBe(0); // skipped

      release();
      await otherWorker;
      await ticker.run();
      expect(ticks).toBe(1); // runs once the lock is free
    } finally {
      attendance.tick = original;
    }
  }, 30_000); // the last tick() recomputes every tenant in the shared test database; slow while other test files run
});
