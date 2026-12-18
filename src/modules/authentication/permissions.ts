/**
 * Role-based access control.
 *
 * This map is the single source of truth. The server enforces it in the DAL
 * (`requirePermission` in src/server/dal/auth.dal.ts) for every admin page, Server Action and Route Handler.
 * The UI may also use `can()` to hide buttons, but hiding is never the protection.
 */
export const ROLES = ["SUPER_ADMIN", "ADMIN", "FINANCE_MANAGER", "EVENT_MANAGER"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "dashboard.view",
  "registrations.view",
  "registrations.manage", // cancel / reject / edit a registration
  "payments.view",
  "payments.verify", // verify or reject a submitted payment
  "payments.refund",
  "attendees.view",
  "reports.view",
  "reports.export", // CSV/Excel with personal data
  "settings.event", // event name, date, venue, contact
  "settings.fee", // fee per person, max guests, registration open/close
  "settings.paymentMethods", // which numbers members send money to — highest risk
  "users.manage", // create admins, change roles, disable, revoke sessions
  "audit.view",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  SUPER_ADMIN: PERMISSIONS,
  ADMIN: [
    "dashboard.view",
    "registrations.view",
    "registrations.manage",
    "payments.view",
    "payments.verify",
    "attendees.view",
    "reports.view",
    "audit.view",
  ],
  FINANCE_MANAGER: [
    "dashboard.view",
    "registrations.view",
    "payments.view",
    "payments.verify",
    "payments.refund",
    "reports.view",
    "reports.export",
  ],
  EVENT_MANAGER: ["dashboard.view", "registrations.view", "attendees.view", "settings.event"],
};

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  FINANCE_MANAGER: "Finance Manager",
  EVENT_MANAGER: "Event Manager",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function permissionsFor(role: Role): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}

/** Admin password rules (checked on the server whenever a password is set). */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
