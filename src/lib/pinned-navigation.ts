import { hasFeature, permissionFeature, routeFeature } from "./plan-features";
import { portalNavigation, PortalRole } from "./portal-navigation";

export type PinnedNavigationAccess = {
  role: PortalRole;
  permissions: string[];
  plan?: string;
  isOrganizationOwner?: boolean;
};

/** Stable across label changes; portal context is intentionally part of the ID. */
export function pinnedNavigationId(role: PortalRole, path: string) {
  return `${role}:${path || "/"}`;
}

export function pinnedNavigationScopeKey(scope: { role: PortalRole; schoolId?: string | null; organizationId?: string | null; branchId?: string | null }) {
  return [scope.role, scope.schoolId || "platform", scope.organizationId || "none", scope.branchId || "all"].join("_");
}

/** Returns only catalog entries the current actor can already see and access. */
export function eligiblePinnedNavigationIds(access: PinnedNavigationAccess) {
  const portal = portalNavigation[access.role];
  if (!portal) return [];
  const unique = new Set<string>();
  for (const group of portal.groups) {
    for (const item of group.items) {
      const id = pinnedNavigationId(access.role, item.path);
      if (unique.has(id)) continue;
      if (item.path.startsWith("/organization") && !access.isOrganizationOwner) continue;
      if (item.permission && !access.permissions.includes(item.permission)) continue;
      if (access.role !== "SUPER_ADMIN" && item.permission) {
        const permissionFeatureName = permissionFeature(item.permission);
        if (permissionFeatureName && !hasFeature(access.plan, permissionFeatureName)) continue;
      }
      const feature = routeFeature(portal.root + item.path);
      if (access.role !== "SUPER_ADMIN" && feature && !hasFeature(access.plan, feature)) continue;
      unique.add(id);
    }
  }
  return [...unique];
}

const DEFAULT_PIN_CANDIDATES: Partial<Record<PortalRole, string[]>> = {
  SCHOOL_ADMIN: ["", "/students", "/finance", "/finance/generate", "/finance/collection"],
  FINANCE: ["", "/generate", "/collection", "/defaulters", "/expenses"],
};

/** Suggested pins shown only until the user customizes their pinned pages. */
export function defaultPinnedNavigationIds(access: PinnedNavigationAccess, eligible: string[]) {
  const allowed = new Set(eligible);
  return (DEFAULT_PIN_CANDIDATES[access.role] || [])
    .map((path) => pinnedNavigationId(access.role, path))
    .filter((id) => allowed.has(id))
    .slice(0, 5);
}

/** Deduplicates stale persisted IDs and caps sidebar growth. */
export function sanitizePinnedNavigationIds(requested: string[], eligible: string[], maximum = 40) {
  const allowed = new Set(eligible);
  return [...new Set(requested.filter((id) => allowed.has(id)))].slice(0, maximum);
}
