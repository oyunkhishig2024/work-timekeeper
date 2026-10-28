import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ApiError, forbidden } from "../common/api-error";
import { DatabaseService, type Db } from "../database/database.service";
import { AuditService } from "../audit/audit.service";
import type { AuthContext, RequestMeta } from "../auth/auth.types";
import { PasswordService } from "../auth/password.service";
import { canManageRole, type Role } from "../auth/roles";
import { SessionService } from "../auth/session.service";
import { ScopeService } from "../access/scope.service";
import { notifyOrgAdmins } from "../notifications/enqueue";

export interface CreatedUser {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  /** Shown once. The user must change it at first login. */
  temporaryPassword: string;
}

interface Actor {
  userId: string | null;
  role: string;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly scopes: ScopeService,
  ) {}

  /** Used by the API (Org Admin creates HR/Manager) and by the bootstrap CLI. */
  async create(
    tenantId: string,
    input: {
      username: string;
      displayName: string;
      role: Exclude<Role, "EMPLOYEE">;
      /** The person's own employee record: they then register a phone and record their own attendance (PRD 4). */
      employeeId?: string | null;
    },
    actor: Actor,
    meta: RequestMeta,
  ): Promise<CreatedUser> {
    const temporaryPassword = this.passwords.generateTemporary();
    const passwordHash = await this.passwords.hash(temporaryPassword);
    return this.db.withTenant(tenantId, async (tx) => {
      if (input.employeeId) {
        const employee = await tx.query<{ status: string }>(
          "SELECT status FROM employee WHERE id = $1",
          [input.employeeId],
        );
        if (!employee.rows[0])
          throw new ApiError(404, "EMPLOYEE_NOT_FOUND", "The employee does not exist.");
        if (employee.rows[0].status !== "ACTIVE") {
          throw new ApiError(409, "EMPLOYEE_NOT_ACTIVE", "Only an active employee can be linked.");
        }
      }
      let id: string;
      try {
        const { rows } = await tx.query<{ id: string }>(
          `INSERT INTO user_account (tenant_id, username, display_name, password_hash, role, employee_id)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [
            tenantId,
            input.username,
            input.displayName,
            passwordHash,
            input.role,
            input.employeeId ?? null,
          ],
        );
        id = rows[0]!.id;
      } catch (error) {
        const code = (error as { code?: string; constraint?: string }).code;
        const constraint = (error as { constraint?: string }).constraint ?? "";
        if (code === "23505" && constraint.includes("employee")) {
          throw new ApiError(409, "EMPLOYEE_HAS_ACCOUNT", "That employee already has a login.");
        }
        if (code === "23505") {
          throw new ApiError(409, "USERNAME_TAKEN", "That username is already in use.");
        }
        if (code === "23503") {
          throw new ApiError(404, "EMPLOYEE_NOT_FOUND", "The employee does not exist.");
        }
        throw error;
      }
      await this.audit.record(tx, {
        tenantId,
        action: "user.created",
        actorUserId: actor.userId,
        actorRole: actor.role,
        entityType: "user_account",
        entityId: id,
        after: { username: input.username, role: input.role, employeeId: input.employeeId ?? null },
        ...meta,
      });
      return {
        id,
        username: input.username,
        displayName: input.displayName,
        role: input.role,
        temporaryPassword,
      };
    });
  }

  /** Staff accounts of the tenant (employee logins are managed through the employees API). */
  async list(auth: AuthContext) {
    return this.db.withTenant(auth.tenantId, async (tx) => {
      const { rows } = await tx.query(
        `SELECT u.id, u.username, u.display_name AS "displayName", u.role, u.status,
                u.totp_enabled AS "totpEnabled", u.must_change_password AS "mustChangePassword",
                u.last_login_at AS "lastLoginAt", u.employee_id AS "employeeId",
                (SELECT e.full_name FROM employee e WHERE e.id = u.employee_id) AS "employeeName",
                (SELECT count(*)::int FROM user_scope s WHERE s.user_id = u.id) AS "scopeRules"
           FROM user_account u WHERE u.role <> 'EMPLOYEE' ORDER BY u.username`,
      );
      return rows;
    });
  }

  /**
   * Links a staff account (Org Admin, HR, Manager) to the person's own employee record, or unlinks it (`null`). Linked, the
   * person registers a phone and records their own attendance like any employee (PRD 4, v1.32); the web app is unchanged.
   * One login per employee: an employee that already has a login (their own employee login, or another staff account) is refused.
   */
  async linkEmployee(
    auth: AuthContext,
    userId: string,
    employeeId: string | null,
    meta: RequestMeta,
  ) {
    return this.db.withTenant(auth.tenantId, async (tx) => {
      const { rows } = await tx.query<{ role: Role; employeeId: string | null }>(
        'SELECT role, employee_id AS "employeeId" FROM user_account WHERE id = $1 FOR UPDATE',
        [userId],
      );
      const user = rows[0];
      if (!user) throw new ApiError(404, "USER_NOT_FOUND", "User not found.");
      if (user.role === "EMPLOYEE") {
        throw new ApiError(
          409,
          "NOT_A_STAFF_ACCOUNT",
          "An employee login always belongs to its employee; only staff accounts are linked.",
        );
      }
      if (user.role === "BOSS" && employeeId !== null) {
        throw new ApiError(
          409,
          "BOSS_NOT_TRACKED",
          "A Boss is not tracked (no phone, no arrival or departure), so there is no employee record to link.",
        );
      }
      if (employeeId !== null) {
        const employee = await tx.query<{ status: string }>(
          "SELECT status FROM employee WHERE id = $1",
          [employeeId],
        );
        if (!employee.rows[0])
          throw new ApiError(404, "EMPLOYEE_NOT_FOUND", "The employee does not exist.");
        if (employee.rows[0].status !== "ACTIVE") {
          throw new ApiError(409, "EMPLOYEE_NOT_ACTIVE", "Only an active employee can be linked.");
        }
        const taken = await tx.query(
          "SELECT 1 FROM user_account WHERE employee_id = $1 AND id <> $2",
          [employeeId, userId],
        );
        if ((taken.rowCount ?? 0) > 0) {
          throw new ApiError(409, "EMPLOYEE_HAS_ACCOUNT", "That employee already has a login.");
        }
      }
      await tx.query("UPDATE user_account SET employee_id = $2 WHERE id = $1", [
        userId,
        employeeId,
      ]);
      // A phone session of the old link must not keep recording for someone else (web sessions stay).
      await tx.query(
        "UPDATE auth_session SET revoked_at = now() WHERE user_id = $1 AND device_id IS NOT NULL AND revoked_at IS NULL",
        [userId],
      );
      await this.audit.record(tx, {
        tenantId: auth.tenantId,
        action: "user.employee_linked",
        actorUserId: auth.userId,
        actorRole: auth.role,
        entityType: "user_account",
        entityId: userId,
        before: { employeeId: user.employeeId },
        after: { employeeId },
        ...meta,
      });
      return { userId, employeeId };
    });
  }

  async getScope(auth: AuthContext, userId: string) {
    return this.db.withTenant(auth.tenantId, async (tx) => {
      await this.loadScopable(tx, userId);
      return this.readScope(tx, userId);
    });
  }

  /**
   * Replaces the locations and departments a Manager (or scoped HR) may see (PRD 4). A Manager with no scope
   * sees nothing; an HR user with no scope sees everything.
   */
  async setScope(
    auth: AuthContext,
    userId: string,
    input: { locationIds: string[]; departmentIds: string[] },
    meta: RequestMeta,
  ) {
    const locationIds = [...new Set(input.locationIds)];
    const departmentIds = [...new Set(input.departmentIds)];
    return this.db.withTenant(auth.tenantId, async (tx) => {
      await this.loadScopable(tx, userId);
      const locations = await tx.query("SELECT 1 FROM location WHERE id = ANY($1::uuid[])", [
        locationIds,
      ]);
      const departments = await tx.query("SELECT 1 FROM department WHERE id = ANY($1::uuid[])", [
        departmentIds,
      ]);
      if (locations.rowCount !== locationIds.length) {
        throw new ApiError(400, "LOCATION_NOT_FOUND", "Some locations do not exist.");
      }
      if (departments.rowCount !== departmentIds.length) {
        throw new ApiError(400, "DEPARTMENT_NOT_FOUND", "Some departments do not exist.");
      }
      const before = await this.readScope(tx, userId);
      await tx.query("DELETE FROM user_scope WHERE user_id = $1", [userId]);
      for (const locationId of locationIds) {
        await tx.query(
          "INSERT INTO user_scope (tenant_id, user_id, location_id) VALUES ($1, $2, $3)",
          [auth.tenantId, userId, locationId],
        );
      }
      for (const departmentId of departmentIds) {
        await tx.query(
          "INSERT INTO user_scope (tenant_id, user_id, department_id) VALUES ($1, $2, $3)",
          [auth.tenantId, userId, departmentId],
        );
      }
      await this.audit.record(tx, {
        tenantId: auth.tenantId,
        action: "user.scope_set",
        actorUserId: auth.userId,
        actorRole: auth.role,
        entityType: "user_account",
        entityId: userId,
        before,
        after: { locationIds, departmentIds },
        ...meta,
      });
      return { locationIds, departmentIds };
    });
  }

  private async readScope(tx: Db, userId: string) {
    const { rows } = await tx.query<{ location_id: string | null; department_id: string | null }>(
      "SELECT location_id, department_id FROM user_scope WHERE user_id = $1",
      [userId],
    );
    return {
      locationIds: rows.flatMap((r) => (r.location_id ? [r.location_id] : [])),
      departmentIds: rows.flatMap((r) => (r.department_id ? [r.department_id] : [])),
    };
  }

  /** Only HR and Manager accounts have a configurable scope (Org Admin sees everything). */
  private async loadScopable(tx: Db, userId: string): Promise<void> {
    const { rows } = await tx.query<{ role: Role }>("SELECT role FROM user_account WHERE id = $1", [
      userId,
    ]);
    if (!rows[0]) throw new ApiError(404, "USER_NOT_FOUND", "User not found.");
    if (rows[0].role !== "HR" && rows[0].role !== "MANAGER") {
      throw new ApiError(
        409,
        "SCOPE_NOT_APPLICABLE",
        "Only HR and Manager accounts have a data scope.",
      );
    }
  }

  /** HR-assisted / admin password reset: new one-time password, all sessions revoked (PRD 15.2). */
  async resetPassword(
    auth: AuthContext,
    targetId: string,
    meta: RequestMeta,
  ): Promise<{ id: string; temporaryPassword: string }> {
    return this.db.withTenant(auth.tenantId, async (tx) => {
      const target = await this.loadManageable(tx, auth, targetId);
      // An employee reads the one-time password from a slip and types it on a phone; staff keep the longer one.
      const temporaryPassword =
        target.role === "EMPLOYEE"
          ? this.passwords.generateReadable()
          : this.passwords.generateTemporary();
      const passwordHash = await this.passwords.hash(temporaryPassword);
      await this.applyPasswordReset(tx, target.id, passwordHash, auth.role);
      await this.announceReset(tx, auth.tenantId);
      await this.audit.record(tx, {
        tenantId: auth.tenantId,
        action: "user.password_reset",
        actorUserId: auth.userId,
        actorRole: auth.role,
        entityType: "user_account",
        entityId: target.id,
        ...meta,
      });
      return { id: target.id, temporaryPassword };
    });
  }

  /**
   * Disables or re-enables an HR, Manager or Boss account (someone leaves, or comes back). A disabled account cannot sign in and all
   * its sessions end. Org Admin accounts are not touched here, and nobody disables themselves. Employee logins follow the
   * employee's own lifecycle (disable / reactivate the employee).
   */
  async setStatus(
    auth: AuthContext,
    targetId: string,
    status: "ACTIVE" | "DISABLED",
    meta: RequestMeta,
  ): Promise<{ id: string; status: "ACTIVE" | "DISABLED" }> {
    return this.db.withTenant(auth.tenantId, async (tx) => {
      const target = await this.loadManageable(tx, auth, targetId);
      if (target.role !== "HR" && target.role !== "MANAGER" && target.role !== "BOSS") {
        throw new ApiError(
          409,
          "NOT_A_STAFF_ACCOUNT",
          "Only HR, Manager and Boss accounts are disabled here; an employee login follows its employee.",
        );
      }
      await tx.query("UPDATE user_account SET status = $2 WHERE id = $1", [target.id, status]);
      if (status === "DISABLED") await this.sessions.revokeAllForUser(tx, target.id);
      await this.audit.record(tx, {
        tenantId: auth.tenantId,
        action: status === "DISABLED" ? "user.disabled" : "user.enabled",
        actorUserId: auth.userId,
        actorRole: auth.role,
        entityType: "user_account",
        entityId: target.id,
        ...meta,
      });
      return { id: target.id, status };
    });
  }

  /** Removes a user's authenticator (lost phone). They must set it up again at next login. */
  async resetTotp(auth: AuthContext, targetId: string, meta: RequestMeta): Promise<{ id: string }> {
    return this.db.withTenant(auth.tenantId, async (tx) => {
      const target = await this.loadManageable(tx, auth, targetId);
      await this.applyTotpReset(tx, target.id);
      await this.announceReset(tx, auth.tenantId);
      await this.audit.record(tx, {
        tenantId: auth.tenantId,
        action: "user.totp_reset",
        actorUserId: auth.userId,
        actorRole: auth.role,
        entityType: "user_account",
        entityId: target.id,
        ...meta,
      });
      return { id: target.id };
    });
  }

  /**
   * Recovery from the server console (`cli/reset-password.ts`) for the case the web app cannot help: the only Organization Admin
   * forgot the password or lost the authenticator phone. Whoever runs it already has the server, so no role check applies; the
   * action is audited as `system:cli`. Always sets a new one-time password; `totp` also removes the authenticator.
   */
  async resetFromConsole(
    tenantId: string,
    username: string,
    options: { totp: boolean },
    meta: RequestMeta,
    /** Who runs it: the server console by default, or a Super Admin from the platform page. */
    actorOverride?: Actor,
  ): Promise<{
    username: string;
    role: Role;
    temporaryPassword: string;
    totpRemoved: boolean;
    activeOrgAdmins: number;
  }> {
    const temporaryPassword = this.passwords.generateTemporary();
    const passwordHash = await this.passwords.hash(temporaryPassword);
    return this.db.withTenant(tenantId, async (tx) => {
      const { rows } = await tx.query<{ id: string; username: string; role: Role; status: string }>(
        "SELECT id, username, role, status FROM user_account WHERE lower(username) = lower($1) FOR UPDATE",
        [username],
      );
      const target = rows[0];
      if (!target)
        throw new ApiError(404, "USER_NOT_FOUND", `No user "${username}" in this organization.`);
      if (target.status !== "ACTIVE") {
        throw new ApiError(
          409,
          "USER_DISABLED",
          `The account "${target.username}" is disabled; reactivate it first.`,
        );
      }
      await this.applyPasswordReset(
        tx,
        target.id,
        passwordHash,
        actorOverride?.role ?? "system:cli",
      );
      if (options.totp) await this.applyTotpReset(tx, target.id);
      await this.announceReset(tx, tenantId);
      const actor = {
        tenantId,
        actorUserId: actorOverride?.userId ?? null,
        actorRole: actorOverride?.role ?? "system:cli",
        entityType: "user_account",
        entityId: target.id,
        ...meta,
      };
      await this.audit.record(tx, { ...actor, action: "user.password_reset" });
      if (options.totp) await this.audit.record(tx, { ...actor, action: "user.totp_reset" });
      const admins = await tx.query<{ n: string }>(
        "SELECT count(*) AS n FROM user_account WHERE role = 'ORG_ADMIN' AND status = 'ACTIVE'",
      );
      return {
        username: target.username,
        role: target.role,
        temporaryPassword,
        totpRemoved: options.totp,
        activeOrgAdmins: Number(admins.rows[0]?.n ?? 0),
      };
    });
  }

  /** A new one-time password: the old one stops working, every session ends, a lockout is cleared, a change is forced. */
  private async applyPasswordReset(
    tx: Db,
    userId: string,
    passwordHash: string,
    by: string,
  ): Promise<void> {
    // The one-time password expires after 72 hours (trigger of migration 0037); `by` is shown to the person at first sign-in.
    await tx.query(
      `UPDATE user_account
          SET password_hash = $2, must_change_password = true, failed_login_count = 0, locked_until = NULL,
              password_reset_at = now(), password_reset_by = $3
        WHERE id = $1`,
      [userId, passwordHash, by],
    );
    await this.sessions.revokeAllForUser(tx, userId);
  }

  /** Removes the authenticator and its recovery codes; the person sets it up again at the next sign-in. */
  private async applyTotpReset(tx: Db, userId: string): Promise<void> {
    await tx.query(
      `UPDATE user_account
          SET totp_enabled = false, totp_secret_enc = NULL, totp_last_step = NULL
        WHERE id = $1`,
      [userId],
    );
    await tx.query("DELETE FROM user_recovery_code WHERE user_id = $1", [userId]);
    await this.sessions.revokeAllForUser(tx, userId);
  }

  private async loadManageable(
    tx: Db,
    auth: AuthContext,
    targetId: string,
  ): Promise<{ id: string; role: Role }> {
    const { rows } = await tx.query<{ id: string; role: Role }>(
      "SELECT id, role FROM user_account WHERE id = $1 FOR UPDATE",
      [targetId],
    );
    const target = rows[0];
    if (!target) throw new ApiError(404, "USER_NOT_FOUND", "User not found.");
    if (target.id === auth.userId) {
      throw forbidden("Use the account settings to change your own credentials.");
    }
    if (!canManageRole(auth.role, target.role)) throw forbidden();
    // An employee login belongs to an employee; only someone who may see that employee may reset it (data scope, PRD 4).
    if (target.role === "EMPLOYEE") {
      const scope = await this.scopes.forUser(tx, auth);
      const params: unknown[] = [target.id];
      const visible = await tx.query(
        `SELECT 1 FROM user_account u JOIN employee e ON e.id = u.employee_id
          WHERE u.id = $1 AND ${this.scopes.employeeCondition(scope, "e", params)}`,
        params,
      );
      if ((visible.rowCount ?? 0) === 0)
        throw new ApiError(404, "USER_NOT_FOUND", "User not found.");
    }
    return target;
  }

  /** Every admin-made reset is announced to the Organization Admins (generic text: it passes through push services). */
  private async announceReset(tx: Db, tenantId: string): Promise<void> {
    await notifyOrgAdmins(tx, tenantId, {
      kind: "PASSWORD_RESET",
      title: "Нууц үг сэргээгдлээ",
      body: "Хэрэглэгчийн нууц үг эсвэл authenticator сэргээгдлээ. Аудитын бүртгэлээс шалгана уу.",
      link: "/users",
      dedupeKey: `password-reset:${randomUUID()}`,
    });
  }
}
