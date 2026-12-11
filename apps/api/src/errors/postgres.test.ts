import { describe, expect, it } from "vitest";
import { mapPostgresError } from "./postgres";

describe("mapPostgresError", () => {
  it.each([
    [{ code: "P0001", message: "QUOTA_EXCEEDED: max_active_partners=10" }, "QUOTA_EXCEEDED", 403],
    [{ code: "P0001", message: "SUBSCRIPTION_READ_ONLY" }, "SUBSCRIPTION_READ_ONLY", 403],
    [
      { code: "P0001", message: "LAST_OWNER: an organization must keep at least one owner" },
      "INVALID_STATE",
      409,
    ],
    [{ code: "42501", message: "FORBIDDEN" }, "FORBIDDEN", 403],
    [
      { code: "42501", message: 'new row violates row-level security policy for table "partners"' },
      "FORBIDDEN",
      403,
    ],
    [{ code: "P0002", message: "NOT_FOUND" }, "NOT_FOUND", 404],
    [
      { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" },
      "NOT_FOUND",
      404,
    ],
    [
      { code: "23505", message: 'duplicate key value violates unique constraint "x"' },
      "CONFLICT",
      409,
    ],
    [{ code: "P0001", message: "INVITATION_EXPIRED" }, "INVITATION_EXPIRED", 410],
    [{ code: "XX000", message: "something internal at /var/lib" }, "INTERNAL_ERROR", 500],
  ])("maps %o", (input, code, status) => {
    const error = mapPostgresError(input);
    expect(error.code).toBe(code);
    expect(error.status).toBe(status);
  });

  it("never leaks the database message to clients", () => {
    const error = mapPostgresError({
      code: "23505",
      message: 'duplicate key value violates unique constraint "partners_org_email_uniq"',
    });
    expect(error.message).not.toMatch(/partners_org_email_uniq/);
  });
});
