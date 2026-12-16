export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://acadivo-gbu9.onrender.com/api"
    : "http://localhost:5000/api");

// CSRF is a double-submit cookie on the API host plus a token in JSON.
// The frontend cannot read an API-host cookie when it lives on another
// subdomain (app.example.com vs api.example.com), so the token is kept in
// memory from login/refresh/GET /auth/csrf — never from document.cookie.
let memoryCsrfToken: string | null = null;
function rememberCsrf(data: any) {
  const token = data?.data?.csrfToken;
  if (typeof token === "string" && token) memoryCsrfToken = token;
}
async function ensureCsrfToken(): Promise<string | null> {
  if (memoryCsrfToken) return memoryCsrfToken;
  if (typeof fetch !== "function") return null;
  try {
    const response = await fetch(`${API_BASE}/auth/csrf`, { credentials: "include" });
    const data = await response.json().catch(() => ({}));
    rememberCsrf(data);
  } catch {
    /* refresh/login still proceed; the server rejects a missing header */
  }
  return memoryCsrfToken;
}

function accessTokenNeedsRefresh(token: string | null): boolean {
  if (!token || typeof atob !== "function") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp !== "number") return false;
    return payload.exp * 1000 - Date.now() <= 90_000;
  } catch {
    return false;
  }
}

let refreshInFlight: Promise<string> | null = null;
// Access tokens are intentionally memory-only. Refresh tokens are HttpOnly cookies
// and must never be persisted or returned to browser JavaScript.
let memoryAccessToken: string | null = null;
let sessionRevision = 0;
function setMemoryAccessToken(token: string | null) {
  if (memoryAccessToken !== token) sessionRevision++;
  memoryAccessToken = token;
}
export function apiSessionCacheKey() { return String(sessionRevision); }
function emitSessionExpired() {
  setMemoryAccessToken(null);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("acadivo:session-expired"));
  }
}
async function refreshAccessToken(failedToken: string | null): Promise<string> {
  if (refreshInFlight) return refreshInFlight;
  const refresh = async () => {
    const current = memoryAccessToken;
    if (current && current !== failedToken && !accessTokenNeedsRefresh(current)) return current;
    const postRefresh = async (body: string) => {
      const csrf = await ensureCsrfToken();
      return fetch(`${API_BASE}/auth/refresh-token`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        },
        body,
      });
    };
    let response: Response;
    try {
      response = await postRefresh("{}");
    } catch {
      throw Object.assign(
        new Error("Cannot connect to the school service. Please check your connection and try again."),
        { status: 0, transient: true },
      );
    }
    const data = await response.json().catch(() => ({}));
    rememberCsrf(data);
    if (!response.ok || !data.data?.accessToken) {
      const authFailure = response.status === 400 || response.status === 401 || response.status === 403 || (response.ok && !data.data?.accessToken);
      if (authFailure) setMemoryAccessToken(null);
      throw Object.assign(
        new Error(authFailure ? "Please sign in again." : data.message || "We couldn't refresh your session. Please try again."),
        { status: response.status || 401, authFailure, transient: !authFailure },
      );
    }
    const token = data.data.accessToken as string;
    setMemoryAccessToken(token);
    return token;
  };
  // Coordinate refresh across both parallel requests and tabs where Web Locks is supported.
  const task = (async (): Promise<string> => {
    if (typeof navigator !== "undefined" && navigator.locks?.request) {
      try {
        return await navigator.locks.request("acadivo:refresh-session", refresh);
      } catch (error: any) {
        if (error?.name === "SecurityError" || error?.name === "NotSupportedError") {
          return refresh();
        }
        throw error;
      }
    }
    return refresh();
  })();
  refreshInFlight = task;
  try { return await task; } finally { if (refreshInFlight === task) refreshInFlight = null; }
}

let dataRevision = 0;
export function invalidateApiReads() {
  dataRevision++;
}
const inFlight = new Map<string, Promise<any>>();
export function apiFetch(
  endpoint: string,
  options: RequestInit = {},
  retriedAfterRefresh = false,
): Promise<any> {
  const method = (options.method || "GET").toUpperCase();
  if (method !== "GET" || options.signal || typeof window === "undefined")
    return requestJson(endpoint, options, retriedAfterRefresh);
  const key = [
    memoryAccessToken,
    sessionStorage.getItem("acadivo:branch"),
    dataRevision,
    endpoint,
    JSON.stringify(options.headers || {}),
  ].join("|");
  const pending = inFlight.get(key);
  if (pending) return pending;
  const task = requestJson(endpoint, options, retriedAfterRefresh);
  inFlight.set(key, task);
  void task
    .finally(() => {
      if (inFlight.get(key) === task) inFlight.delete(key);
    })
    .catch(() => {});
  return task;
}
export function optionalPhotoRequest(endpoint: string, method = "GET") {
  return (
    method.toUpperCase() === "GET" &&
    /^\/student-media\/(?:staff\/)?[a-f0-9]{24}\/photo(?:\?|$)/i.test(endpoint)
  );
}
export function friendlyApiError(status: number, message: string) {
  if (typeof message !== "string")
    return "Please review your information and try again.";
  if(status===401) return "Your session has ended. Please sign in again.";
  if(status===403 && /Missing required permission|Role '.+' is not authorized|Missing permission/i.test(message)) return "Your account does not have permission to use this feature. Please contact your school administrator.";
  if (status >= 500)
    return "We couldn't complete this request. Please try again in a moment. Contact your school administrator if it continues.";
  if (status === 404 && /^Student not found\.?$/i.test(message))
    return "This student record is no longer available. Refresh the list and select the student again.";
  if (
    /API endpoint .*not found|Cast to ObjectId|MongoServerError|ValidationError|ECONNREFUSED|stack trace/i.test(
      message,
    )
  )
    return "This service is temporarily unavailable. Please refresh the page or contact your school administrator.";
  return message;
}
async function requestJson(
  endpoint: string,
  options: RequestInit = {},
  retriedAfterRefresh = false,
  retriedAfterCsrf = false,
) {
  let token = memoryAccessToken;

  let refreshedProactively = false;
  if (
    token &&
    !retriedAfterRefresh &&
    !endpoint.startsWith("/auth/login") &&
    !endpoint.startsWith("/auth/refresh") &&
    !endpoint.startsWith("/public/") &&
    accessTokenNeedsRefresh(token)
  ) {
    try {
      token = await refreshAccessToken(token);
      refreshedProactively = true;
    } catch (refreshError: any) {
      if (refreshError?.authFailure) {
        emitSessionExpired();
        throw Object.assign(new Error("Your session has ended. Please sign in again."), { status: 401 });
      }
    }
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes((options.method || 'GET').toUpperCase()) &&
    !endpoint.startsWith("/auth/login") &&
    !endpoint.startsWith("/public/")
  ) {
    const csrf = await ensureCsrfToken();
    if (csrf) headers["X-CSRF-Token"] = csrf;
  }

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
    const branch = sessionStorage.getItem("acadivo:branch");
    if (
      branch &&
      !endpoint.startsWith("/auth/login") &&
      !endpoint.startsWith("/public/")
    )
      headers["X-Acadivo-Branch"] = branch;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch (error: any) {
    if (error?.name === "AbortError") throw error;
    throw Object.assign(
      new Error(
        "Cannot connect to the school service. Please check your connection and try again.",
      ),
      { status: 0, url: `${API_BASE}${endpoint}` },
    );
  }

  if (
    response.status === 401 &&
    !retriedAfterRefresh &&
    !refreshedProactively &&
    !endpoint.startsWith("/auth/login") &&
    !endpoint.startsWith("/auth/refresh")
  ) {
    try {
      await refreshAccessToken(token);
      return requestJson(endpoint, options, true);
    } catch (refreshError: any) {
      if (refreshError?.transient) {
        const message =
          refreshError.message ||
          "Cannot connect to the school service. Please check your connection and try again.";
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("acadivo:feedback", {
              detail: { type: "error", message },
            }),
          );
        }
        throw Object.assign(new Error(message), { status: refreshError.status ?? 0 });
      }
      /* The normal unauthorized response below clears the session. */
    }
  }

  let data: any;
  try {
    data = await response.json();
  } catch {
    data = {
      message: "The server returned an unreadable response. Please try again.",
    };
  }
  rememberCsrf(data);

  // A stale in-memory token (e.g. another tab re-logged in and rotated the
  // cookie) fails the double-submit check. Re-read the current cookie value
  // once and retry before surfacing the error.
  if (
    !retriedAfterCsrf &&
    response.status === 403 &&
    /csrf/i.test(String(data?.message || "")) &&
    !["GET", "HEAD", "OPTIONS"].includes(
      (options.method || "GET").toUpperCase(),
    )
  ) {
    memoryCsrfToken = null;
    await ensureCsrfToken();
    return requestJson(endpoint, options, retriedAfterRefresh, true);
  }

  if (!response.ok) {
    const rawMessage =
      data.errors?.[0] ||
      data.message ||
      "The request could not be completed. Please review your information and try again.";
    let message =
      endpoint.startsWith("/auth/login") && response.status === 401
        ? rawMessage
        : friendlyApiError(response.status, rawMessage);
    let retryAfterSeconds: number | undefined;
    if (response.status === 429) {
      const retryAfter = Number(response.headers.get("Retry-After"));
      retryAfterSeconds = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : undefined;
      message = retryAfterSeconds
        ? `Too many requests. Please wait ${retryAfterSeconds} seconds and try again.`
        : "Too many requests. Please wait a moment and try again.";
    }
    const missingOptionalPhoto =
      response.status === 404 && optionalPhotoRequest(endpoint, options.method);
    if (typeof window !== "undefined") {
      if (!missingOptionalPhoto)
        window.dispatchEvent(
          new CustomEvent("acadivo:feedback", {
            detail: { type: "error", message },
          }),
        );
      if (response.status === 403 && !endpoint.startsWith("/auth/"))
        window.dispatchEvent(
          new CustomEvent("acadivo:subscription-restricted"),
        );
      if (response.status === 401 && !endpoint.startsWith("/auth/login")) {
        emitSessionExpired();
      }
    }
    throw Object.assign(new Error(message), { status: response.status, retryAfterSeconds });
  }

  if (endpoint.startsWith("/auth/change-password")) {
    setMemoryAccessToken(null);
  }
  const method = (options.method || "GET").toUpperCase();
  if (
    typeof window !== "undefined" &&
    method !== "GET" &&
    data.message &&
    !endpoint.startsWith("/auth/") &&
    !/\/(preview|bulk-preview|export|sheet)(?:\?|$)/.test(endpoint)
  ) {
    window.dispatchEvent(
      new CustomEvent("acadivo:feedback", {
        detail: { type: "success", message: data.message },
      }),
    );
  }

  if (
    typeof window !== "undefined" &&
    !["GET", "HEAD"].includes(method) &&
    !endpoint.startsWith("/auth/") &&
    !/\/(preview|bulk-preview|export|sheet|initialize)(?:\?|$)/.test(endpoint)
  ) {
    dataRevision++;
    const detail = { resource: endpoint.split("/")[1] };
    window.dispatchEvent(new CustomEvent("acadivo:data-changed", { detail }));
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("acadivo:record-updates");
      channel.postMessage(detail);
      channel.close();
    }
  }
  return data;
}

export const authApi = {
  login: async (credentials: any) => {
    const data = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    if (data.data?.accessToken && typeof window !== "undefined") {
      sessionStorage.removeItem("acadivo:branch");
      setMemoryAccessToken(data.data.accessToken);
      rememberCsrf(data);
    }
    return data;
  },
  registerSchool: async (schoolData: any) => {
    return apiFetch("/public/register-school", {
      method: "POST",
      body: JSON.stringify(schoolData),
    });
  },
  changePassword: async (payload: { currentPassword: string; newPassword: string; confirmPassword: string }) => {
    const data = await apiFetch("/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (data.data?.accessToken && typeof window !== "undefined") {
      setMemoryAccessToken(data.data.accessToken);
      rememberCsrf(data);
    }
    return data;
  },
  changeEmail: async (payload: { newEmail: string; currentPassword: string }) => {
    return apiFetch("/auth/change-email", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  updateProfile: async (payload: { name: string }) => {
    return apiFetch("/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  confirmEmailChange: async (token: string) => {
    return apiFetch("/auth/confirm-email-change", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
  },
  emailStatus: async () => {
    return apiFetch("/auth/email-status");
  },
  getMe: async () => {
    return apiFetch("/auth/me");
  },
  logout: async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } finally {
      setMemoryAccessToken(null);
      memoryCsrfToken = null;
    }
  },
};

export async function privateFile(endpoint: string, options: RequestInit = {}) {
  let tokenUsed = memoryAccessToken;
  if (!['GET', 'HEAD', 'OPTIONS'].includes((options.method || 'GET').toUpperCase())) {
    await ensureCsrfToken();
  }
  const make = () => {
    const headers = new Headers(options.headers);
    if (typeof options.body === "string" && !headers.has("Content-Type"))
      headers.set("Content-Type", "application/json");
    tokenUsed = memoryAccessToken;
    headers.set(
      "Authorization",
      `Bearer ${tokenUsed || ""}`,
    );
    if (!['GET', 'HEAD', 'OPTIONS'].includes((options.method || 'GET').toUpperCase())) {
      const csrf = memoryCsrfToken;
      if (csrf) headers.set("X-CSRF-Token", csrf);
    }
    const branch = sessionStorage.getItem("acadivo:branch");
    if (branch) headers.set("X-Acadivo-Branch", branch);
    return fetch(`${API_BASE}${endpoint}`, {
      ...options,
      credentials: "include",
      headers,
    });
  };
  if (accessTokenNeedsRefresh(tokenUsed)) {
    try {
      await refreshAccessToken(tokenUsed);
    } catch (refreshError: any) {
      if (refreshError?.authFailure) {
        emitSessionExpired();
        throw Object.assign(new Error("Your session has ended. Please sign in again."), { status: 401 });
      }
    }
  }
  let response = await make();
  if (response.status === 401) {
    try {
      await refreshAccessToken(tokenUsed);
    } catch (refreshError: any) {
      if (refreshError?.authFailure) {
        emitSessionExpired();
      }
      throw refreshError;
    }
    response = await make();
    if (response.status === 401) {
      emitSessionExpired();
    }
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw Object.assign(
      new Error(
        friendlyApiError(
          response.status,
          error.errors?.[0] ||
            error.message ||
            "The file could not be downloaded. Please retry.",
        ),
      ),
      { status: response.status },
    );
  }
  if (
    (response.headers.get("Content-Type") || "").includes("application/json") ||
    (response.headers.get("Content-Type") || "").includes("text/html")
  )
    throw new Error(
      "The server did not return a downloadable file. Please sign in again or retry.",
    );
  const blob = await response.blob();
  if (!blob.size) throw new Error("The generated file is empty. Please retry.");
  return blob;
}
export async function downloadPrivate(endpoint: string, name: string) {
  const url = URL.createObjectURL(await privateFile(endpoint));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
