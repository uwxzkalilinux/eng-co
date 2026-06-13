import { Role } from "@prisma/client";

// Role hierarchy map
export const ROLE_HIERARCHY: Record<Role, number> = {
  SUPER_ADMIN: 3,
  PROJECT_MANAGER: 2,
  ENGINEER: 1,
};

// Route permission map — which roles can access which path prefixes
export const ROLE_ROUTES: Record<string, Role[]> = {
  "/admin": ["SUPER_ADMIN"],
  "/manager": ["SUPER_ADMIN", "PROJECT_MANAGER"],
  "/engineer": ["SUPER_ADMIN", "PROJECT_MANAGER", "ENGINEER"],
};

// Redirect targets by role after login
export const ROLE_HOME: Record<Role, string> = {
  SUPER_ADMIN: "/admin/users",
  PROJECT_MANAGER: "/manager/dashboard",
  ENGINEER: "/engineer/tasks",
};

/**
 * Check if a role has access to a given route prefix.
 */
export function canAccess(role: Role, pathname: string): boolean {
  for (const [prefix, allowedRoles] of Object.entries(ROLE_ROUTES)) {
    if (pathname.startsWith(prefix)) {
      return allowedRoles.includes(role);
    }
  }
  return true; // public routes
}

/**
 * Returns true if `role` is at or above the `requiredRole` in hierarchy.
 */
export function hasMinimumRole(role: Role, requiredRole: Role): boolean {
  return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[requiredRole];
}
