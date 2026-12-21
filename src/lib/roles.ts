// Shared (client + server + proxy safe): no server-only imports here.

export const ROLES = ['admin', 'staff', 'gym'] as const;
export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Roles that use the staff portal (/staff/login -> /staff/dashboard). */
export const STAFF_PORTAL_ROLES: readonly Role[] = ['admin', 'staff'];
/** Roles that use the gym portal (/gym/login -> /gym/dashboard). */
export const GYM_PORTAL_ROLES: readonly Role[] = ['gym'];

export const ROLE_HOME: Record<Role, string> = {
  admin: '/staff/dashboard',
  staff: '/staff/dashboard',
  gym: '/gym/dashboard',
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  staff: 'Staff',
  gym: 'GYM',
};
