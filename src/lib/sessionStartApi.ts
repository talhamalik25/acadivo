import { apiFetch } from "./api";

const base = "/finance/session-vouchers";

export const sessionStartApi = {
  getSettings: () => apiFetch(`${base}/settings`),
  updateSettings: (payload: any) => apiFetch(`${base}/settings`, { method: "PUT", body: JSON.stringify(payload) }),
  getWorklist: (params: Record<string, string | number | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
    return apiFetch(`${base}/worklist?${q.toString()}`);
  },
  preview: (payload: any) => apiFetch(`${base}/preview`, { method: "POST", body: JSON.stringify(payload) }),
  generate: (payload: any) => apiFetch(`${base}/generate`, { method: "POST", body: JSON.stringify(payload) }),
  summary: () => apiFetch(`${base}/summary`),
  jobStatus: (jobId: string) => apiFetch(`${base}/jobs/${encodeURIComponent(jobId)}`),
  voucherPrintData: (challanId: string) => apiFetch(`${base}/challans/${encodeURIComponent(challanId)}/print-data`),
  listChallans: (params: Record<string, string | number | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
    return apiFetch(`${base}/challans?${q.toString()}`);
  },
  promotionPreview: (payload: any) => apiFetch(`${base}/promotion/preview`, { method: "POST", body: JSON.stringify(payload) }),
  promotionConfirm: (payload: any) => apiFetch(`${base}/promotion/confirm`, { method: "POST", body: JSON.stringify(payload) }),
};
