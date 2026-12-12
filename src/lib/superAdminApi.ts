import { apiFetch } from "./api";

function qs(params: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") p.append(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const superAdminApi = {
  getAnalytics: (period = "month") => apiFetch("/super-admin/analytics?period=" + encodeURIComponent(period)),
  getPendingSchools: () => apiFetch("/super-admin/pending-schools"),
  getAllSchools: (params: { search?: string; status?: string; plan?: string; accountStatus?: string; sort?: string; order?: string; page?: number; limit?: number } = {}) =>
    apiFetch("/super-admin/all-schools" + qs(params)),
  createSchool: (payload: Record<string, any>) =>
    apiFetch("/super-admin/schools", { method: "POST", body: JSON.stringify(payload) }),
  updateSchool: (schoolId: string, payload: Record<string, any>) =>
    apiFetch(`/super-admin/schools/${schoolId}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteSchool: (schoolId: string) =>
    apiFetch(`/super-admin/schools/${schoolId}`, { method: "DELETE" }),
  manageSubscription: (schoolId: string, payload: Record<string, any>) =>
    apiFetch(`/super-admin/schools/${schoolId}/subscription`, { method: "POST", body: JSON.stringify(payload) }),
  getSubscriptions: (params: { status?: string; plan?: string; search?: string; expiringWithinDays?: number } = {}) =>
    apiFetch("/super-admin/subscriptions" + qs(params)),
  upsertPlan: (payload: Record<string, any>) =>
    apiFetch("/super-admin/plans", { method: "POST", body: JSON.stringify(payload) }),
  getSchoolDetails: (id: string) => apiFetch(`/super-admin/schools/${id}`),
  approveSchool: (schoolId: string, options?: { plan?: string; notes?: string }) =>
    apiFetch("/super-admin/approve-school", {
      method: "POST",
      body: JSON.stringify({ schoolId, ...(options?.plan ? { plan: options.plan } : {}), ...(options?.notes ? { notes: options.notes } : {}) }),
    }),
  rejectSchool: (schoolId: string, reason?: string) =>
    apiFetch("/super-admin/reject-school", {
      method: "POST",
      body: JSON.stringify({ schoolId, reason }),
    }),
  extendTrial: (schoolId: string, days: number = 7) =>
    apiFetch("/super-admin/extend-trial", {
      method: "POST",
      body: JSON.stringify({ schoolId, days }),
    }),
  updateSubscriptionStatus: (schoolId: string, status: string, plan?: string) =>
    apiFetch("/super-admin/update-subscription", {
      method: "POST",
      body: JSON.stringify({ schoolId, status, plan }),
    }),
  resetAdminPassword: (userId: string, newPassword?: string) =>
    apiFetch("/super-admin/reset-admin-password", {
      method: "POST",
      body: JSON.stringify({ userId, newPassword }),
    }),
  updateUserEmail: (userId: string, email: string) =>
    apiFetch(`/super-admin/users/${userId}/email`, { method: "PATCH", body: JSON.stringify({ email }) }),
  getAllUsers: (params: { search?: string; schoolId?: string; role?: string; status?: string; page?: number; limit?: number } = {}) =>
    apiFetch("/super-admin/all-users" + qs(params)),
  getAuditLogs: (params: { search?: string; action?: string; schoolId?: string; page?: number; limit?: number } = {}) =>
    apiFetch("/super-admin/audit-logs" + qs(params)),
  getPlans: () => apiFetch("/super-admin/plans"),
};
