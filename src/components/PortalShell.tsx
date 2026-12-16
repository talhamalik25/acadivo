"use client";
import { DocumentStyleSetupNotice } from "./DocumentStyleSetupNotice";
import { confirmAction } from "./ConfirmationHost";
import { useOptionalParent } from "@/lib/parent-context";
import { AttendanceSetup } from "./StaffAttendanceWorkspace";
import { SubscriptionWarning } from "./SubscriptionOverview";
import { canManageSchoolBilling } from "@/lib/billing-access";
import ChangePassword from "./ChangePassword";
import ChangeEmail from "./ChangeEmail";
import ChangeName from "./ChangeName";
import BranchSwitcher from "./BranchSwitcher";
import { routeFeature } from "@/lib/plan-features";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  GripVertical,
  LayoutGrid,
  LogOut,
  Menu,
  Pin,
  Search,
  Settings,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { portalThemeVars } from "@/lib/themeColor";
import { apiFetch, authApi } from "@/lib/api";
import { portalNavigation, PortalRole } from "@/lib/portal-navigation";
import PublicLogo from "./PublicLogo";
import { NavigationIcon } from "./NavigationIcon";
import { ScreenshotPrivacy } from "./ScreenshotPrivacy";
import SchoolLogo from "./SchoolLogo";
import { Presence, RouteMotion } from "./Motion";
import AcadivoAssistant from "./AcadivoAssistant";
import { AssistantLogo, useAssistantBrand } from "./AssistantBranding";
import { pinnedNavigationId } from "@/lib/pinned-navigation";
import { accessibleSchoolReportTabs } from "./ReportsTabs";
import { accessibleFeeSetupTabs } from "./FeeSetupTabs";
import { accessibleFeeRecordsTabs } from "./FeeRecordsTabs";

export default function PortalShell({
  role,
  children,
}: {
  role: PortalRole;
  children: React.ReactNode;
}) {
  const { user, clearSession, refreshUser } = useAuth();
  const assistantBrand = useAssistantBrand(user);
  const pathname = usePathname(),
    router = useRouter();
  const config = portalNavigation[role];
  const base =
    role !== "SUPER_ADMIN" && user?.school?.slug
      ? "/" + user.school.slug + "/" + config.scoped
      : config.root;
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [railTooltip, setRailTooltip] = useState<{ label: string; top: number } | null>(null);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [sectionsLoaded, setSectionsLoaded] = useState(false);
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [pinsLoaded, setPinsLoaded] = useState(false);
  const [pinsBusy, setPinsBusy] = useState(false);
  const [pinsError, setPinsError] = useState("");
  const [branchPreferenceScope, setBranchPreferenceScope] = useState("");
  const touchPinDrag = useRef<{ id: string; y: number; moved: boolean } | null>(null);
  const parent = useOptionalParent();
  const parentChild = parent?.selected;
  const notificationEndpoint =
    "/workspace/notifications" +
    (role === "PARENT" && parentChild ? "?studentId=" + parentChild : "");
  const notificationScope = useRef(notificationEndpoint);
  notificationScope.current = notificationEndpoint;
  useEffect(() => {
    if (role === "PARENT") {
      setMenu(null);
      setNotifications(null);
    }
  }, [parentChild, role]);
  const [drawer, setDrawer] = useState(false),
    [menu, setMenu] = useState<"profile" | "notifications" | null>(null);
  const [query, setQuery] = useState(""),
    [assistant, setAssistant] = useState(false);
  const [notifications, setNotifications] = useState<any>(null),
    [notificationError, setNotificationError] = useState("");
  const nav = useRef<HTMLElement>(null),
    main = useRef<HTMLElement>(null),
    header = useRef<HTMLDivElement>(null),
    searchInputRef = useRef<HTMLInputElement>(null);
  const focusOrigin = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  useEffect(() => {
    if (drawer || assistant || passwordOpen) {
      return () => {
        if (focusOrigin.current?.isConnected) focusOrigin.current.focus();
      };
    }
  }, [drawer, assistant, passwordOpen]);
  const storageKey = "acadivo:nav:" + user?.id + ":" + role;
  const sidebarCollapseStorageKey = "acadivo:sidebar-collapsed:" + role;
  useEffect(() => {
    try {
      setSidebarCollapsed(localStorage.getItem(sidebarCollapseStorageKey) === "true");
    } catch {
      setSidebarCollapsed(false);
    }
  }, [sidebarCollapseStorageKey]);
  function toggleSidebarCollapsed() {
    setSidebarCollapsed((previous) => {
      const next = !previous;
      try {
        localStorage.setItem(sidebarCollapseStorageKey, String(next));
      } catch {
        // Keep the current in-memory preference when storage is unavailable.
      }
      return next;
    });
  }
  function showRailTooltip(event: React.MouseEvent<HTMLElement> | React.FocusEvent<HTMLElement>, label: string) {
    const bounds = event.currentTarget.getBoundingClientRect();
    setRailTooltip({ label, top: bounds.top + bounds.height / 2 });
  }
  useEffect(() => {
    setBranchPreferenceScope(sessionStorage.getItem("acadivo:branch") || "all");
  }, [user?.id]);
  const billingOnly =
    role === "SCHOOL_ADMIN" &&
    (user?.school?.accountStatus === "DEACTIVATED" ||
      user?.status === "PENDING_APPROVAL" ||
      (!!user?.school?.status &&
        !["ACTIVE", "TRIAL"].includes(user.school.status)));
  const needsAttendanceSetup =
    role === "SCHOOL_ADMIN" &&
    !billingOnly &&
    !!user?.school &&
    !user.school.attendanceSetupCompletedAt &&
    (user.isOrganizationOwner || user.branchId === user.school._id);
  const accessibleReportTabs = accessibleSchoolReportTabs(user);
  const accessibleFeeTabs = accessibleFeeSetupTabs(user);
  const accessibleFeeRecordTabs = accessibleFeeRecordsTabs(user);
  const seenNavKeys = new Set<string>();
  const groups = billingOnly
    ? [
        {
          label: "Subscription",
          items: [
            { label: "Subscription status", path: "/subscription" },
            { label: "Payment verification", path: "/payments" },
          ],
        },
      ]
    : config.groups.map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          const navKey = ((item.reportsEntry || item.feeSetupEntry || item.feeRecordsEntry) ? item.label : item.path || item.label).toLowerCase();
          if (seenNavKeys.has(navKey)) return false;

          const isAllowed = item.reportsEntry
            ? accessibleReportTabs.length > 0
            : item.feeSetupEntry
              ? accessibleFeeTabs.length > 0
              : item.feeRecordsEntry
                ? accessibleFeeRecordTabs.length > 0
            :
            (role === "SUPER_ADMIN" || !["/subscription", "/payments"].includes(item.path) || canManageSchoolBilling(user)) &&
            (!item.permission ||
              user?.permissions?.includes(item.permission)) &&
            (role === "SUPER_ADMIN" ||
              !routeFeature(config.root + item.path) ||
              !!user?.features?.includes(
                routeFeature(config.root + item.path)!,
              )) &&
            (item.path !== "/attendance/devices" ||
              user?.school?.attendanceMode === "BIOMETRIC") &&
            (!item.path.startsWith("/organization") ||
              user?.isOrganizationOwner);

          if (isAllowed) {
            seenNavKeys.add(navKey);
          }
          return isAllowed;
        }),
      }));
  const links = groups.flatMap((group) => group.items);
  const sidebarGroups = groups.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.hideFromSidebar),
  }));
  const sidebarLinks = sidebarGroups.flatMap((group) => group.items);
  const sidebarPath = (item: (typeof links)[number]) =>
    item.reportsEntry ? accessibleReportTabs[0]?.path || item.path
      : item.feeSetupEntry ? accessibleFeeTabs[0]?.path || item.path
      : item.feeRecordsEntry ? accessibleFeeRecordTabs[0]?.path || item.path
      : item.path;
  const sidebarItemActive = (item: (typeof links)[number]) =>
    item.reportsEntry
      ? ["/reports/basic", "/reports", "/intelligence"].some((path) => pathname === base + path || pathname.startsWith(base + path + "/"))
      : item.feeSetupEntry
        ? accessibleFeeTabs.some((tab) => pathname === base + tab.path || pathname.startsWith(base + tab.path + "/"))
        : item.feeRecordsEntry
          ? accessibleFeeRecordTabs.some((tab) => pathname === base + tab.path || pathname.startsWith(base + tab.path + "/"))
      : pathname === base + item.path.split("?")[0];
  const sectionStorageKey = "acadivo:sidebar-sections:" + role;
  const sectionLabels = sidebarGroups
    .filter((group) => group.items.length > 0)
    .map((group) => group.label);
  const activeSectionLabels = sidebarGroups
    .filter((group) =>
      group.items.some((item) => {
        const itemPath = sidebarPath(item).split("?")[0];
        const href = base + itemPath;
        return itemPath
          ? pathname === href || pathname.startsWith(href + "/")
          : pathname === base || pathname === base + "/";
      }),
    )
    .map((group) => group.label);
  const sectionSignature = sectionLabels.join("|");
  const activeSectionSignature = activeSectionLabels.join("|");
  useEffect(() => {
    let saved: Record<string, boolean> = {};
    try {
      const stored = localStorage.getItem(sectionStorageKey);
      if (stored) saved = JSON.parse(stored);
    } catch {
      saved = {};
    }
    const next = Object.fromEntries(
      sectionSignature.split("|").filter(Boolean).map((label) => [label, saved[label] === true]),
    );
    activeSectionSignature.split("|").filter(Boolean).forEach((label) => {
      next[label] = true;
    });
    setOpenSections(next);
    setSectionsLoaded(true);
  }, [role, sectionStorageKey, sectionSignature, activeSectionSignature]);
  useEffect(() => {
    const activeLabels = activeSectionSignature.split("|").filter(Boolean);
    if (!sectionsLoaded || activeLabels.length === 0) return;
    setOpenSections((previous) => {
      const next = { ...previous };
      let changed = false;
      activeLabels.forEach((label) => {
        if (!next[label]) {
          next[label] = true;
          changed = true;
        }
      });
      if (!changed) return previous;
      try {
        localStorage.setItem(sectionStorageKey, JSON.stringify(next));
      } catch {
        // Keep the current in-memory state when storage is unavailable.
      }
      return next;
    });
  }, [activeSectionSignature, sectionStorageKey, sectionsLoaded]);
  function toggleSection(label: string) {
    setOpenSections((previous) => {
      const next = { ...previous, [label]: !previous[label] };
      try {
        localStorage.setItem(sectionStorageKey, JSON.stringify(next));
      } catch {
        // Keep the current in-memory state when storage is unavailable.
      }
      return next;
    });
  }
  const pinnedItems = pinnedIds
    .map((id) => links.find((item) => pinnedNavigationId(role, item.path) === id))
    .filter((item): item is (typeof links)[number] => !!item);
  useEffect(() => {
    if (!user?.id || !branchPreferenceScope) return;
    let live = true;
    setPinsLoaded(false);
    setPinnedIds([]);
    setPinsError("");
    apiFetch("/workspace/pinned-pages")
      .then((response) => {
        if (live) {
          setPinnedIds(Array.isArray(response.data?.items) ? response.data.items : []);
          setPinsLoaded(true);
          setPinsError("");
        }
      })
      .catch((error: any) => {
        if (live) {
          setPinsLoaded(false);
          setPinsError(error?.message || "Pinned pages could not be loaded. Reload to retry.");
        }
      });
    return () => { live = false; };
  }, [user?.id, role, branchPreferenceScope, user?.branchId, user?.school?._id, user?.school?.plan, user?.school?.status, user?.permissions, user?.features]);
  async function savePinnedPages(next: string[]) {
    if (pinsBusy) return;
    const previous = pinnedIds;
    setPinnedIds(next);
    setPinsBusy(true);
    setPinsError("");
    try {
      const response = await apiFetch("/workspace/pinned-pages", { method: "PUT", body: JSON.stringify({ items: next }) });
      setPinnedIds(Array.isArray(response.data?.items) ? response.data.items : next);
    } catch (error: any) {
      setPinnedIds(previous);
      setPinsError(error?.message || "Pinned pages could not be saved. Your previous order was restored.");
    } finally { setPinsBusy(false); }
  }
  function movePinnedItem(sourceId: string, targetId: string) {
    if (pinsBusy || sourceId === targetId) return;
    const next = [...pinnedIds];
    const sourceIndex = next.indexOf(sourceId), targetIndex = next.indexOf(targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, sourceId);
    void savePinnedPages(next);
  }
  function togglePinnedItem(id: string) {
    if (pinsBusy) return;
    void savePinnedPages(pinnedIds.includes(id) ? pinnedIds.filter((item) => item !== id) : [...pinnedIds, id]);
  }
  const current =
    links
      .filter((item) => item.path && pathname.startsWith(base + sidebarPath(item)))
      .sort((a, b) => sidebarPath(b).length - sidebarPath(a).length)[0]?.label || "Overview";
  useEffect(() => {
    if (nav.current)
      nav.current.scrollTop = Number(sessionStorage.getItem(storageKey) || 0);
  }, [storageKey]);
  useEffect(() => {
    setDrawer(false);
    setMenu(null);
    setQuery("");
    main.current?.scrollTo({ top: 0 });
  }, [pathname]);
  useEffect(() => {
    function close(event: MouseEvent) {
      if (header.current && !header.current.contains(event.target as Node)) {
        setMenu(null);
        setQuery("");
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDrawer(false);
        setMenu(null);
        setAssistant(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  useEffect(() => {
    if (!drawer) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawer]);
  useEffect(() => {
    if (!user?.id || billingOnly || (role === "PARENT" && !parentChild)) return;
    let live = true;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      apiFetch(notificationEndpoint)
        .then((response) => {
          if (live) setNotifications(response.data);
        })
        .catch(() => {});
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      live = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [user?.id, billingOnly, notificationEndpoint, parentChild, role]);
  async function openNotifications() {
    if (menu === "notifications") {
      setMenu(null);
      return;
    }
    setMenu("notifications");
    setNotificationError("");
    setNotifications(null);
    try {
      const scope = notificationEndpoint;
      const result = await apiFetch(scope);
      if (notificationScope.current === scope) setNotifications(result.data);
    } catch (e: any) {
      setNotificationError(e.message);
    }
  }
  async function markRead(id: string) {
    try {
      await apiFetch("/workspace/notifications/" + id + "/read", {
        method: "PATCH",
      });
      setNotifications((previous: any) => ({
        ...previous,
        items: previous.items.map((item: any) =>
          item.id === id ? { ...item, isRead: true } : item,
        ),
        unreadCount: Math.max(0, previous.unreadCount - 1),
      }));
    } catch (e: any) {
      setNotificationError(e.message);
    }
  }
  async function logout() {
    if (
      !(await confirmAction(
        "Are you sure you want to log out of your Acadivo account?",
        { title: "Confirm Logout", confirmLabel: "Log Out" },
      ))
    )
      return;
    try {
      await authApi.logout();
    } finally {
      clearSession();
      router.replace(
        user?.school?.slug ? "/" + user.school.slug + "/login" : "/login",
      );
    }
  }
  const brand = (mobile = false) => {
    const collapsed = sidebarCollapsed && !mobile;
    return (
      <div className="relative shrink-0 border-b border-zinc-200">
        <Link
          href={base}
          title={collapsed ? "Acadivo" : undefined}
          className={"ui-sidebar-brand block border-0 " + (collapsed ? "!px-4 !pb-14 !pt-4" : "px-6 py-5")}
        >
          {collapsed ? (
            role === "SUPER_ADMIN" ? (
              <PublicLogo className="mx-auto h-9 w-9 !aspect-square" />
            ) : (
              <div className="mx-auto grid h-9 w-9 place-items-center rounded-lg border border-zinc-200 bg-zinc-50 text-sm font-semibold">
                <SchoolLogo />
              </div>
            )
          ) : (
            <>
              <PublicLogo className="w-32" />
              {role !== "SUPER_ADMIN" && (
                <div className="mt-4 flex items-center gap-2.5">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-zinc-50 text-sm font-semibold">
                    <SchoolLogo />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-neutral-900">
                      {user?.school?.name || "Your school"}
                    </p>
                    <p className="text-[11px] text-neutral-500">{config.title}</p>
                  </div>
                </div>
              )}
              {role === "SUPER_ADMIN" && (
                <p className="mt-3 text-xs text-neutral-500">{config.title}</p>
              )}
            </>
          )}
        </Link>
        {!mobile && (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={"absolute grid h-8 w-8 place-items-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 " + (sidebarCollapsed ? "bottom-3 left-1/2 -translate-x-1/2" : "right-4 top-4")}
          >
            {sidebarCollapsed ? <ChevronsRight size={17} /> : <ChevronsLeft size={17} />}
          </button>
        )}
      </div>
    );
  };
  const railLink = (item: (typeof links)[number], href: string, active: boolean) => (
    <Link
      key={item.label + href}
      href={href}
      title={item.label}
      aria-current={active ? "page" : undefined}
      onMouseEnter={(event) => showRailTooltip(event, item.label)}
      onMouseLeave={() => setRailTooltip(null)}
      onFocus={(event) => showRailTooltip(event, item.label)}
      onBlur={() => setRailTooltip(null)}
      className={"group relative flex h-10 w-10 items-center justify-center rounded-md transition-colors duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 motion-reduce:transition-none " + (active ? "!bg-brand-600 !text-white shadow-sm [&>svg]:!text-white focus-visible:!outline-white" : "text-neutral-500 hover:!bg-brand-600 hover:!text-white hover:[&>svg]:!text-white [&>svg]:!text-neutral-500")}
    >
      <NavigationIcon label={item.label} />
      <span className="sr-only">{item.label}</span>
    </Link>
  );
  const navigation = (mobile = false) => (
    <nav
      ref={mobile ? undefined : nav}
      aria-label={config.title}
      onScroll={(event) => {
        if (!mobile)
          sessionStorage.setItem(
            storageKey,
            String(event.currentTarget.scrollTop),
          );
      }}
      className={"ui-sidebar-nav min-h-0 flex-1 overflow-y-auto overscroll-contain py-5 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-transparent hover:[&::-webkit-scrollbar-thumb]:bg-zinc-300 [&::-webkit-scrollbar-track]:bg-transparent " + (!mobile && sidebarCollapsed ? "px-4" : "px-3")}
    >
      {!mobile && sidebarCollapsed ? (
        <>
          {pinsLoaded && pinnedItems.length > 0 && (
            <section aria-label="Pinned Pages" className="mb-3 flex flex-col items-center gap-1 border-b border-neutral-200 pb-3">
              {pinnedItems.map((item) => railLink(item, base + item.path, pathname === base + item.path.split("?")[0]))}
            </section>
          )}
          {sidebarGroups.map((group, index) => (
            group.items.length > 0 ? (
              <section key={group.label} className={(index > 0 || pinnedItems.length > 0 ? "border-t border-neutral-200 pt-3 " : "") + "mb-3 flex flex-col items-center gap-1"}>
                {group.items.map((item) => railLink(item, base + sidebarPath(item), sidebarItemActive(item)))}
              </section>
            ) : null
          ))}
        </>
      ) : <>
      {pinsLoaded && pinnedItems.length > 0 && (
        <section aria-label="Pinned Pages" className="mb-3 pb-1">
          <h2 className="mb-2 mt-2 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wider text-neutral-800 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-950 motion-reduce:transition-none"><span aria-hidden="true" className="h-4 w-[3px] shrink-0 rounded-full bg-red-600" /><Pin size={12} aria-hidden="true" className="shrink-0 text-red-600" />Pinned Pages</h2>
          {pinnedItems.map((item, index) => {
            const id = pinnedNavigationId(role, item.path);
            const active = pathname === base + item.path.split("?")[0];
            return (
              <div key={id} data-pinned-id={id} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); movePinnedItem(event.dataTransfer.getData("text/plain"), id); }} className={"group mb-1 flex items-center gap-1 rounded-lg transition-colors duration-150 ease-out hover:bg-brand-600 motion-reduce:transition-none " + (active ? "bg-brand-600 shadow-sm" : "")}>
                <button type="button" draggable={!pinsBusy} disabled={pinsBusy || pinnedItems.length < 2} title="Drag to reorder" aria-label={`Drag to reorder ${item.label}; use the move buttons for keyboard access`} className={"touch-none cursor-grab rounded-md w-0 overflow-hidden p-0 text-zinc-400 opacity-0 pointer-events-none transition-all duration-150 ease-out hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 motion-reduce:transition-none group-hover:w-auto group-hover:overflow-visible group-hover:p-1.5 group-hover:text-white group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:w-auto group-focus-within:overflow-visible group-focus-within:p-1.5 group-focus-within:opacity-100 group-focus-within:pointer-events-auto max-md:w-auto max-md:overflow-visible max-md:p-1.5 max-md:opacity-100 max-md:pointer-events-auto disabled:cursor-default " + (active ? "!w-auto !overflow-visible !p-1.5 !text-white !opacity-100 !pointer-events-auto focus-visible:!outline-white" : "")} onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", id); }} onTouchStart={(event) => { touchPinDrag.current = { id, y: event.touches[0]?.clientY || 0, moved: false }; }} onTouchMove={(event) => { const drag = touchPinDrag.current; const touch = event.touches[0]; if (!drag || !touch || Math.abs(touch.clientY - drag.y) < 8) return; drag.moved = true; event.preventDefault(); }} onTouchEnd={(event) => { const drag = touchPinDrag.current; touchPinDrag.current = null; if (!drag?.moved) return; const touch = event.changedTouches[0]; const target = touch && document.elementFromPoint(touch.clientX, touch.clientY)?.closest<HTMLElement>("[data-pinned-id]"); if (target?.dataset.pinnedId) movePinnedItem(drag.id, target.dataset.pinnedId); }}>
                  <GripVertical size={14} />
                </button>
                <Link href={base + item.path} title={item.label} aria-current={active ? "page" : undefined} className={"relative flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 !text-[14px] font-medium transition-all duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 motion-reduce:transition-none group-hover:!bg-brand-600 group-hover:!text-white group-hover:[&>svg]:!text-white " + (active ? "!border-transparent !bg-transparent !text-white font-semibold shadow-none [&>svg]:!text-white focus-visible:!outline-white" : "text-neutral-700 hover:!bg-brand-600 hover:!text-white hover:[&>svg]:translate-x-0.5 hover:[&>svg]:!text-white [&>svg]:!text-neutral-500 [&>svg]:transition-transform [&>svg]:duration-150 [&>svg]:ease-out motion-reduce:[&>svg]:transition-none")}>
                  <NavigationIcon label={item.label} />
                  <span className="min-w-0 flex-1 break-words">{item.label}</span>
                </Link>
                <div className={"flex shrink-0 items-center w-0 overflow-hidden opacity-0 pointer-events-none group-hover:w-auto group-hover:overflow-visible group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:w-auto group-focus-within:overflow-visible group-focus-within:opacity-100 group-focus-within:pointer-events-auto max-md:w-auto max-md:overflow-visible max-md:opacity-100 max-md:pointer-events-auto " + (active ? "!w-auto !overflow-visible !opacity-100 !pointer-events-auto" : "")}>
                  <button type="button" disabled={pinsBusy || index === 0} title={`Move ${item.label} up`} aria-label={`Move ${item.label} up`} onClick={() => movePinnedItem(id, pinnedIds[index - 1])} className={"rounded-md p-1.5 text-zinc-400 opacity-0 transition-all duration-150 ease-out hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 motion-reduce:transition-none disabled:hidden group-hover:text-white group-hover:opacity-100 group-focus-within:opacity-100 max-md:opacity-100 " + (active ? "!text-white !opacity-100 focus-visible:!outline-white" : "")}><ChevronUp size={13} /></button>
                  <button type="button" disabled={pinsBusy || index === pinnedItems.length - 1} title={`Move ${item.label} down`} aria-label={`Move ${item.label} down`} onClick={() => movePinnedItem(id, pinnedIds[index + 1])} className={"rounded-md p-1.5 text-zinc-400 opacity-0 transition-all duration-150 ease-out hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 motion-reduce:transition-none disabled:hidden group-hover:text-white group-hover:opacity-100 group-focus-within:opacity-100 max-md:opacity-100 " + (active ? "!text-white !opacity-100 focus-visible:!outline-white" : "")}><ChevronDown size={13} /></button>
                  <button type="button" disabled={pinsBusy} title="Unpin page" aria-label={`Unpin ${item.label}`} aria-pressed="true" onClick={() => togglePinnedItem(id)} className={"rounded-md p-1.5 text-zinc-400 opacity-0 transition-all duration-150 ease-out hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 motion-reduce:transition-none group-hover:text-white group-hover:opacity-100 group-focus-within:opacity-100 max-md:opacity-100 disabled:opacity-40 " + (active ? "!text-white !opacity-100 focus-visible:!outline-white" : "")}><Pin size={14} fill="currentColor" /></button>
                </div>
              </div>
            );
          })}
        </section>
      )}
      {pinsError && <p role="status" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{pinsError}</p>}
      {sidebarGroups.map(
        (group) => {
          if (group.items.length === 0) return null;
          const open = sectionsLoaded
            ? openSections[group.label] === true
            : activeSectionLabels.includes(group.label);
          return (
            <section key={group.label} className="mb-3 last:mb-0">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => toggleSection(group.label)}
                className={"mb-2 flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-neutral-800 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 motion-reduce:transition-none " + (open ? "bg-red-50/60" : "")}
              >
                <span aria-hidden="true" className="h-4 w-[3px] shrink-0 rounded-full bg-red-600" />
                <span>{group.label}</span>
              </button>
              <div className={"grid transition-[grid-template-rows] duration-200 ease-in-out motion-reduce:transition-none " + (open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                <div className="min-h-0 overflow-hidden">
                  {group.items.map((item) => {
                const path = sidebarPath(item);
                const active = sidebarItemActive(item);
                const id = pinnedNavigationId(role, path);
                const pinned = pinnedIds.includes(id);
                return (
                  <div key={item.label} className={"group mb-1 flex items-center gap-1 rounded-lg transition-colors duration-150 ease-out hover:bg-brand-600 motion-reduce:transition-none " + (active ? "bg-brand-600 shadow-sm" : "")}>
                    <Link href={base + path} title={item.label} aria-current={active ? "page" : undefined} className={"relative flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 !text-[14px] font-medium transition-all duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 motion-reduce:transition-none group-hover:!bg-brand-600 group-hover:!text-white group-hover:[&>svg]:!text-white " + (active ? "!border-transparent !bg-transparent !text-white font-semibold shadow-none [&>svg]:!text-white focus-visible:!outline-white" : "text-neutral-700 hover:!bg-brand-600 hover:!text-white hover:[&>svg]:translate-x-0.5 hover:[&>svg]:!text-white [&>svg]:!text-neutral-500 [&>svg]:transition-transform [&>svg]:duration-150 [&>svg]:ease-out motion-reduce:[&>svg]:transition-none")}>
                      <NavigationIcon label={item.label} />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    </Link>
                    <button type="button" disabled={!pinsLoaded || pinsBusy} title={pinned ? "Unpin page" : "Pin page"} aria-label={`${pinned ? "Unpin" : "Pin"} ${item.label}`} aria-pressed={pinned} onClick={() => togglePinnedItem(id)} className={"shrink-0 rounded-md p-1.5 transition-colors duration-150 ease-out hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 motion-reduce:transition-none disabled:opacity-40 group-hover:text-white " + (active ? "!text-white focus-visible:!outline-white" : pinned ? "text-brand-600" : mobile ? "text-zinc-400" : "text-zinc-400 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100")}>
                      <Pin size={14} fill={pinned ? "currentColor" : "none"} />
                    </button>
                  </div>
                );
                  })}
                </div>
              </div>
            </section>
          );
        },
      )}</>}
    </nav>
  );
  const footer = (mobile = false) => (
      <div className={"shrink-0 border-t border-zinc-200 py-4 " + (!mobile && sidebarCollapsed ? "px-4" : "px-5")}>
        <button
          onClick={() => (
            (focusOrigin.current = document.activeElement as HTMLElement),
            setAssistant(true)
          )}
          disabled={billingOnly}
          title={!mobile && sidebarCollapsed ? "Acadivo AI" : undefined}
          onMouseEnter={(event) => !mobile && sidebarCollapsed && showRailTooltip(event, "Acadivo AI")}
          onMouseLeave={() => setRailTooltip(null)}
          onFocus={(event) => !mobile && sidebarCollapsed && showRailTooltip(event, "Acadivo AI")}
          onBlur={() => setRailTooltip(null)}
          className={"flex w-full items-center rounded-md border border-zinc-200 bg-white py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-40 " + (!mobile && sidebarCollapsed ? "justify-center px-0" : "gap-2 px-3")}
        >
          <AssistantLogo brand={assistantBrand} size="compact" decorative />
          {(mobile || !sidebarCollapsed) && <><span>Acadivo AI</span><ChevronRight size={14} className="ml-auto" /></>}
        </button>
      </div>
    );
  return (
    <div
      data-role={role}
      className="portal-shell ui-workspace flex h-dvh overflow-hidden bg-[#f7f7f5] text-[#20232a]"
      style={portalThemeVars(user?.school?.portalThemeColor) as CSSProperties | undefined}
    >
      <a href="#workspace-content" className="ui-skip-link">
        Skip to workspace
      </a>
      <aside className={"ui-sidebar fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-zinc-200/80 bg-white shadow-[1px_0_16px_rgba(24,24,27,0.025)] transition-[width] duration-200 motion-reduce:transition-none md:flex " + (sidebarCollapsed ? "w-[72px]" : "w-64")}>
        {brand()}
        {navigation()}
        {footer()}
      </aside>
      <Presence show={drawer} kind="drawer">
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button
            className="absolute inset-0 bg-black/30"
            onClick={() => setDrawer(false)}
            aria-label="Close navigation"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              const controls =
                event.currentTarget.querySelectorAll<HTMLElement>(
                  "a[href],button:not(:disabled)",
                );
              const first = controls[0],
                last = controls[controls.length - 1];
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
              }
            }}
            className="relative flex h-full w-72 max-w-[85vw] flex-col bg-white"
          >
            <button
              autoFocus
              className="absolute right-3 top-4 p-2"
              onClick={() => setDrawer(false)}
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
            {brand(true)}
            {navigation(true)}
            {footer(true)}
          </aside>
        </div>
      </Presence>
      <div className={"flex min-w-0 flex-1 flex-col transition-[margin-left] duration-200 motion-reduce:transition-none " + (sidebarCollapsed ? "md:ml-[72px]" : "md:ml-64")}>
        <div
          ref={header}
          className="ui-workspace-topbar sticky top-0 z-40 shrink-0 border-b border-neutral-200 bg-white/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] backdrop-blur print:hidden"
        >
          <header className="ui-topbar-row flex h-16 items-center gap-3 px-4 lg:px-7">
            <button
              onClick={() => (
                (focusOrigin.current = document.activeElement as HTMLElement),
                setDrawer(true)
              )}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 md:hidden motion-reduce:transition-none"
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div className="hidden min-w-0 items-center gap-2 text-sm md:flex">
              <span className="text-neutral-500">Workspace</span>
              <ChevronRight size={14} className="shrink-0 text-neutral-400" aria-hidden="true" />
              <span className="truncate text-sm font-semibold text-neutral-900">{current}</span>
            </div>
            <div className="ui-topbar-search relative ml-auto hidden w-64 lg:block">
              <div className="flex h-10 w-full items-center rounded-lg border border-neutral-200 bg-neutral-50 px-3 transition-colors hover:border-neutral-300 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-500/20 motion-reduce:transition-none">
                <Search
                  className="mr-2 shrink-0 text-neutral-400"
                  size={16}
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find a page…"
                  aria-label="Search navigation"
                  className="min-w-0 flex-1 bg-transparent text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                />
                <kbd className="pointer-events-none ml-2 hidden select-none items-center rounded border border-neutral-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-medium text-neutral-400 lg:inline-flex">
                  Ctrl K
                </kbd>
              </div>
              {query && (
                <div className="absolute left-0 top-full mt-2 max-h-72 w-full overflow-auto rounded-xl border border-neutral-200 bg-white p-1.5 shadow-lg">
                  {sidebarLinks
                    .filter((item) =>
                      item.label.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map((item) => (
                      <Link
                        key={item.label}
                        href={base + sidebarPath(item)}
                        className="block rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 motion-reduce:transition-none"
                      >
                        {item.label}
                      </Link>
                    ))}
                  {!sidebarLinks.some((item) =>
                    item.label.toLowerCase().includes(query.toLowerCase()),
                  ) && (
                    <p className="p-3 text-xs text-neutral-500">
                      No matching pages.
                    </p>
                  )}
                </div>
              )}
            </div>
            {!billingOnly && <BranchSwitcher />}
            {!billingOnly && (
              <button
                onClick={() => (
                  (focusOrigin.current = document.activeElement as HTMLElement),
                  setAssistant(true)
                )}
                title="Open Acadivo AI"
                className="ui-topbar-assistant hidden h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-red-200 bg-red-50/50 px-3 text-sm font-medium text-neutral-900 transition-colors hover:border-red-300 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 sm:inline-flex motion-reduce:transition-none"
              >
                <AssistantLogo brand={assistantBrand} size="compact" decorative />
                Ask Acadivo
              </button>
            )}
            {!billingOnly && (
              <button
                onClick={() => void openNotifications()}
                disabled={role === "PARENT" && !parentChild}
                aria-label="Notifications"
                aria-expanded={menu === "notifications"}
                className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50 motion-reduce:transition-none"
              >
                <Bell size={18} aria-hidden="true" />
                {notifications?.unreadCount > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-600 ring-2 ring-white" />
                )}
              </button>
            )}
            <span aria-hidden="true" className="h-6 w-px shrink-0 bg-neutral-200" />
            <button
              onClick={() => setMenu(menu === "profile" ? null : "profile")}
              aria-label="Account menu"
              aria-expanded={menu === "profile"}
              className="flex min-w-0 items-center gap-2.5 rounded-lg px-2 py-1 transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-neutral-100 text-xs font-semibold text-neutral-800 ring-2 ring-red-100">
                {user?.name?.slice(0, 2).toUpperCase()}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block max-w-36 truncate text-sm font-semibold text-neutral-900">
                  {user?.name}
                </span>
                <span className="block text-xs text-neutral-500">
                  {config.title}
                </span>
              </span>
              <ChevronDown size={14} className="shrink-0 text-neutral-400" aria-hidden="true" />
            </button>
          </header>
          <Presence show={menu === "profile"} kind="popover">
            <div className="absolute right-4 top-14 w-64 rounded-xl border border-neutral-200 bg-white p-2 shadow-lg">
              <div className="border-b border-neutral-200 px-3 py-3">
                <p className="text-sm font-semibold text-neutral-900">{user?.name}</p>
                <p className="break-all text-xs text-neutral-500">{user?.email}</p>
                <p className="mt-1 text-xs text-neutral-500">
                  {user?.school?.name || "Acadivo platform"}
                </p>
              </div>
              {!billingOnly && (
                <Link
                  href={
                    base +
                    (links.some((item) => item.path === "/profile")
                      ? "/profile"
                      : "/settings")
                  }
                  className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
                >
                  <Settings size={15} className="text-neutral-500" aria-hidden="true" />
                  Account & settings
                </Link>
              )}
              <button
                onClick={() => {
                  setMenu(null);
                  ((focusOrigin.current =
                    header.current?.querySelector<HTMLButtonElement>(
                      'button[aria-label="Account menu"]',
                    ) || null),
                    setPasswordOpen(true));
                }}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
              >
                Change password
              </button>
              <button
                onClick={() => {
                  setMenu(null);
                  setNameOpen(true);
                }}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
              >
                Change name
              </button>
              <button
                onClick={() => {
                  setMenu(null);
                  setEmailOpen(true);
                }}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
              >
                Change email
              </button>
              <button
                onClick={() => void logout()}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
              >
                <LogOut size={15} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </Presence>
          <Presence show={menu === "notifications"} kind="popover">
            <div className="absolute right-4 top-14 max-h-[70vh] w-[min(360px,calc(100vw-32px))] overflow-auto rounded-lg border border-zinc-200 bg-white p-4 shadow-lg">
              <h2 className="text-sm font-semibold">Notifications</h2>
              {notificationError ? (
                <p role="alert" className="mt-3 text-xs text-red-700">
                  {notificationError}
                </p>
              ) : !notifications ? (
                <p className="mt-3 text-xs text-zinc-500">
                  Loading notifications…
                </p>
              ) : notifications.items.length ? (
                notifications.items.map((item: any) => (
                  <article
                    key={item.id}
                    className="border-b py-3 last:border-0"
                  >
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                      {item.content}
                    </p>
                    <p className="mt-2 text-[10px] text-zinc-400">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                    {item.canMarkRead && !item.isRead && (
                      <button
                        onClick={() => void markRead(item.id)}
                        className="mt-2 text-xs font-medium text-brand-600"
                      >
                        Mark as read
                      </button>
                    )}
                  </article>
                ))
              ) : (
                <p className="mt-4 text-xs text-zinc-500">
                  No notifications available.
                </p>
              )}
            </div>
          </Presence>
        </div>
        {canManageSchoolBilling(user) && (
          <SubscriptionWarning href={base + "/subscription"} />
        )}
        <main
          ref={main}
          id="workspace-content"
          tabIndex={-1}
          className="portal-content min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8"
        >
          <RouteMotion>
            <div className="workspace-pages mx-auto max-w-[1440px]">
              {role === "SCHOOL_ADMIN" && !billingOnly && (
                <DocumentStyleSetupNotice base={base} />
              )}
              {user?.isOrganizationOwner && !user.branchId && (
                <p className="mb-4 rounded-lg border bg-white px-4 py-3 text-xs text-zinc-600">
                  Viewing all branches. Choose a specific branch before creating
                  or editing campus records.
                </p>
              )}
              {billingOnly &&
              !pathname.endsWith("/payments") &&
              !pathname.endsWith("/subscription") ? (
                <p className="text-sm text-zinc-500">
                  Opening subscription settings…
                </p>
              ) : needsAttendanceSetup ? (
                <AttendanceSetup
                  mandatory
                  onComplete={() => void refreshUser()}
                />
              ) : (
                children
              )}
            </div>
          </RouteMotion>
        </main>
      </div>
      <Presence show={passwordOpen} kind="modal">
        <ChangePassword onClose={() => setPasswordOpen(false)} />
      </Presence>
      <Presence show={emailOpen} kind="modal">
        <ChangeEmail currentEmail={user?.email} onClose={() => setEmailOpen(false)} />
      </Presence>
      <Presence show={nameOpen} kind="modal">
        <ChangeName
          currentName={user?.name}
          onClose={() => {
            setNameOpen(false);
            void refreshUser();
          }}
        />
      </Presence>
      <ScreenshotPrivacy />
      {sidebarCollapsed && railTooltip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed left-[84px] z-[60] -translate-y-1/2 whitespace-nowrap rounded-md bg-neutral-900 px-2.5 py-1.5 text-sm font-medium text-white shadow-lg"
          style={{ top: railTooltip.top }}
        >
          {railTooltip.label}
        </div>
      )}
      {user && !billingOnly && (
        <button
          type="button"
          aria-label="Open Acadivo Intelligence"
          aria-haspopup="dialog"
          aria-expanded={assistant && !billingOnly}
          title="Open Acadivo Intelligence"
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-40 inline-flex rounded-full shadow-lg shadow-slate-900/15 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-700 motion-safe:transition motion-safe:hover:-translate-y-1 print:hidden sm:bottom-6 sm:right-6"
          onClick={(event) => {
            focusOrigin.current = event.currentTarget;
            setAssistant(true);
          }}
        >
          <AssistantLogo brand={assistantBrand} size="launcher" decorative />
        </button>
      )}
      <Presence
          show={assistant && !billingOnly}
        kind="drawer"
      >
        <AcadivoAssistant brand={assistantBrand} onClose={() => setAssistant(false)} />
      </Presence>
    </div>
  );
}
