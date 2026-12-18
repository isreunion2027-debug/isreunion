import { describe, expect, it } from "vitest";
import { can, isRole, PERMISSIONS, permissionsFor, ROLES } from "@/modules/authentication/permissions";

describe("RBAC permission map", () => {
  it("gives the super admin every permission", () => {
    for (const p of PERMISSIONS) expect(can("SUPER_ADMIN", p)).toBe(true);
  });

  it("keeps the highest-risk permissions with the super admin only", () => {
    for (const role of ROLES.filter((r) => r !== "SUPER_ADMIN")) {
      expect(can(role, "settings.paymentMethods")).toBe(false);
      expect(can(role, "settings.fee")).toBe(false);
      expect(can(role, "users.manage")).toBe(false);
    }
  });

  it("lets only admins and finance verify payments", () => {
    expect(can("ADMIN", "payments.verify")).toBe(true);
    expect(can("FINANCE_MANAGER", "payments.verify")).toBe(true);
    expect(can("EVENT_MANAGER", "payments.verify")).toBe(false);
    expect(can("EVENT_MANAGER", "payments.view")).toBe(false);
  });

  it("restricts refunds and personal-data export to finance (and super admin)", () => {
    expect(can("FINANCE_MANAGER", "payments.refund")).toBe(true);
    expect(can("FINANCE_MANAGER", "reports.export")).toBe(true);
    expect(can("ADMIN", "payments.refund")).toBe(false);
    expect(can("ADMIN", "reports.export")).toBe(false);
  });

  it("lets every role open the dashboard", () => {
    for (const role of ROLES) expect(can(role, "dashboard.view")).toBe(true);
  });

  it("only lists known permissions for each role", () => {
    for (const role of ROLES) {
      for (const p of permissionsFor(role)) expect(PERMISSIONS).toContain(p);
    }
  });

  it("rejects unknown role strings", () => {
    expect(isRole("SUPER_ADMIN")).toBe(true);
    expect(isRole("super_admin")).toBe(false);
    expect(isRole("ROOT")).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });
});
