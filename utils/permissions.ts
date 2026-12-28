import { AdminRole, Permission, ROLE_PERMISSIONS, ALL_PERMISSIONS } from "@/types/roles";

/**
 * Get all permissions for a given set of roles.
 * Superadmin gets all permissions automatically.
 */
export function getPermissionsForRoles(roles: AdminRole[]): Permission[] {
  if (roles.includes("superadmin")) {
    return [...ALL_PERMISSIONS];
  }

  const permissions = new Set<Permission>();
  for (const role of roles) {
    const rolePerms = ROLE_PERMISSIONS[role];
    if (rolePerms) {
      rolePerms.forEach((p) => permissions.add(p));
    }
  }
  return Array.from(permissions);
}

/**
 * Check if a set of roles grants a specific permission.
 */
export function hasPermission(roles: AdminRole[], permission: Permission): boolean {
  if (roles.includes("superadmin")) return true;
  const userPerms = getPermissionsForRoles(roles);
  return userPerms.includes(permission);
}

/**
 * Check if a set of roles grants ALL of the given permissions.
 */
export function hasAllPermissions(roles: AdminRole[], permissions: Permission[]): boolean {
  if (roles.includes("superadmin")) return true;
  const userPerms = new Set(getPermissionsForRoles(roles));
  return permissions.every((p) => userPerms.has(p));
}

/**
 * Check if a set of roles grants ANY of the given permissions.
 */
export function hasAnyPermission(roles: AdminRole[], permissions: Permission[]): boolean {
  if (roles.includes("superadmin")) return true;
  const userPerms = new Set(getPermissionsForRoles(roles));
  return permissions.some((p) => userPerms.has(p));
}

/**
 * Check if user has any admin role (for POS access).
 */
export function hasAnyAdminRole(roles: AdminRole[]): boolean {
  return roles.length > 0;
}

/**
 * Get the display label for the user's highest priority role.
 */
export function getHighestRoleLabel(roles: AdminRole[]): string {
  const priority: AdminRole[] = [
    "superadmin",
    "site_admin",
    "orders_management",
    "leads_management",
    "inventory_management",
  ];
  for (const role of priority) {
    if (roles.includes(role)) {
      const labels: Record<AdminRole, string> = {
        superadmin: "Super Admin",
        orders_management: "Orders",
        leads_management: "Leads",
        site_admin: "Site Admin",
        inventory_management: "Inventory",
      };
      return labels[role];
    }
  }
  return "User";
}

/**
 * Migrate old single role string to new roles array.
 */
export function migrateOldRole(oldRole: string): AdminRole[] {
  if (oldRole === "superadmin") return ["superadmin"];
  if (oldRole === "admin") {
    return ["orders_management", "leads_management", "site_admin", "inventory_management"];
  }
  return [];
}
