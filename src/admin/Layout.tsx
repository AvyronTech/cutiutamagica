import { financeAccess, financePath, invoicePath, financeTitle } from "@/lib/finance-workspace";
import { saveDisplayPreference, useAdminPreferences } from "./admin-preferences";
import { AdminAccessContext } from "./access-context";
import { canOpenAdminPath } from "@/lib/admin-access-policy";
import { subscribeReportSync } from "./report-sync";
import { useState, useEffect, useRef } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PwaInstallButton } from "@/admin/PwaInstallButton";
import type { AdminNotification } from "@/lib/admin-contracts";
import { adminNotificationLink } from "@/lib/admin-notification-link";
import {
  acknowledgeAdminSection,
  dismissNotification,
  getAdminNotifications,
  getAdminSectionActivity,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/admin.functions";
import {
  LayoutDashboard,
  ShoppingCart,
  History,
  QrCode,
  BarChart3,
  Plug,
  Settings,
  Menu,
  X,
  Bell,
  Search,
  SearchCheck,
  ShoppingBag,
  Truck,
  Wallet,
  AlertTriangle,
  CheckCircle2,
  Info,
  Target,
  UserRoundPlus,
  TrendingUp,
  LogOut,
  Warehouse,
  RotateCcw,
  Store,
  Users,
  Mail,
  BellRing,
  Bot,
  Volume2,
  Music2,
  VolumeX,
  MessageCircle,
  Megaphone,
  DatabaseBackup,
  ShieldCheck,
  WandSparkles,
  Stars,
  Boxes,
  ChevronDown,
  BookOpen,
  Vote,
} from "lucide-react";
import { logoutAdminAccount } from "@/lib/admin-auth.functions";

type NavItem = { path: string; label: string; icon: typeof LayoutDashboard };

const navGroups: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Principal",
    items: [
      { path: "/admin", label: "Prezentare generală", icon: LayoutDashboard },
      { path: financePath, label: financeTitle, icon: Wallet },
      { path: "/admin/shipping", label: "Livrare", icon: Truck },
    ],
  },
  {
    label: "Comerț",
    items: [
      { path: "/admin/orders", label: "Comenzi", icon: ShoppingCart },
      { path: "/admin/products", label: "Produse", icon: ShoppingBag },
      { path: "/admin/magic-vote", label: "Vot Cutiuța Următoare", icon: Vote },
      { path: "/admin/dropshipping", label: "Dropshipping", icon: Boxes },
      {
        path: "/admin/products/identification",
        label: "Identificare, etichete și coduri QR",
        icon: QrCode,
      },
      { path: "/admin/chat", label: "Chat clienți", icon: MessageCircle },
      { path: "/admin/returns", label: "Retururi", icon: RotateCcw },
      { path: "/admin/personalizations", label: "Cutiuțe Personalizate", icon: WandSparkles },
      { path: "/admin/corporate", label: "Cadouri Corporate", icon: Boxes },
    ],
  },
  {
    label: "Social Media Agent",
    items: [
      { path: "/admin/ai", label: "Agent Codex", icon: Bot },
      { path: "/admin/marketing", label: "Marketing", icon: Megaphone },
      { path: "/admin/social", label: "Rețele sociale și postări", icon: BarChart3 },
    ],
  },
  {
    label: "Operațiuni",
    items: [
      { path: "/admin/reviews", label: "Recenzii", icon: MessageCircle },
      { path: "/admin/inventory", label: "Stocuri și aprovizionare", icon: Warehouse },
      { path: "/admin/platforms", label: "Canale de vânzare", icon: Store },
      { path: "/admin/landing-music", label: "Melodii fundal", icon: Music2 },
      { path: "/admin/promotions", label: "Promoții", icon: Target },
      { path: "/admin/newsletter", label: "Newsletter", icon: Mail },
      { path: "/admin/email", label: "E-mail și rapoarte", icon: Mail },
      { path: "/admin/cart-recovery", label: "Magic Recovery Cart", icon: History },
    ],
  },
  {
    label: "Clienți și creștere",
    items: [
      { path: "/admin/customers", label: "Clienți", icon: Users },
      { path: "/admin/rewards", label: "Magic Rewards", icon: Stars },
      { path: "/admin/referrals", label: "Recomandări", icon: UserRoundPlus },
    ],
  },
  {
    label: "Analiză și control",
    items: [
      { path: "/admin/statistics", label: "Statistici și trafic", icon: BarChart3 },
      { path: "/admin/seo", label: "SEO și indexare", icon: SearchCheck },
      { path: "/admin/experiences", label: "Pagini și experiențe", icon: BookOpen },
      { path: "/admin/about", label: "Despre Cutiuță", icon: BookOpen },
      { path: "/admin/notifications", label: "Notificări", icon: BellRing },
      { path: "/admin/integrations", label: "Integrări", icon: Plug },
      { path: "/admin/accounts", label: "Conturi și dispozitive", icon: ShieldCheck },
      { path: "/admin/backups", label: "Backup", icon: DatabaseBackup },
      { path: "/admin/settings", label: "Setări", icon: Settings },
      { path: "/admin/security", label: "Securitate și acces", icon: ShieldCheck },
    ],
  },
];

const sectionActivityKey = ["admin", "section-activity"];

function ActivityBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="ml-auto shrink-0 rounded-full bg-amber-200/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-amber-200">
      {count >= 100 ? "99+" : count}
      <span className="sr-only"> noutăți</span>
    </span>
  );
}

function NotificationIcon({ type }: { type: string }) {
  switch (type) {
    case "alert":
      return <AlertTriangle className="w-4 h-4 text-amber-400" />;
    case "success":
      return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
    case "target":
      return <Target className="w-4 h-4 text-purple-400" />;
    default:
      return <Info className="w-4 h-4 text-blue-400" />;
  }
}

export default function Layout({
  children,
  permissions,
  adminName,
}: {
  children: React.ReactNode;
  permissions: string[];
  adminName: string;
}) {
  const location = useRouterState({ select: (s) => s.location });
  const path = location.pathname.replace(/\/$/, "");
  const finance = financeAccess(permissions, path, (location.search as { tab?: unknown }).tab);
  const inFinance = path === financePath || path === invoicePath;
  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items
        .map((item) =>
          item.path === financePath && finance.landing ? { ...item, path: finance.landing } : item,
        )
        .filter((item) => canOpenAdminPath(item.path, permissions)),
    }))
    .filter((group) => group.items.length);

  const visibleItems = visibleGroups.flatMap((group) => group.items);
  const queryClient = useQueryClient();
  useEffect(() => subscribeReportSync(queryClient), [queryClient]);
  const fetchNotifications = useServerFn(getAdminNotifications);
  const fetchSectionActivity = useServerFn(getAdminSectionActivity);
  const verifySection = useServerFn(acknowledgeAdminSection);
  const readNotification = useServerFn(markNotificationRead);
  const readAllNotifications = useServerFn(markAllNotificationsRead);
  const removeNotification = useServerFn(dismissNotification);
  const logout = useServerFn(logoutAdminAccount);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const { sound: soundEnabled, notifications: alertSeconds, menu } = useAdminPreferences();
  const previousUnread = useRef(0);

  const activeNavItem = [...visibleItems]
    .sort((a, b) => b.path.length - a.path.length)
    .find(
      (item) =>
        (inFinance && item.path === finance.landing) ||
        location.pathname === item.path ||
        (item.path !== "/admin" && location.pathname.startsWith(`${item.path}/`)),
    );

  const notificationsQuery = useQuery({
    queryKey: ["admin", "notifications"],
    queryFn: () => fetchNotifications(),
    staleTime: 30_000,
    refetchInterval: alertSeconds * 1000,
  });
  const notifications = notificationsQuery.data?.notifications ?? [];
  const sectionActivity = useQuery({
    queryKey: sectionActivityKey,
    queryFn: () => fetchSectionActivity(),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  }).data;
  const badgeCount = (path: string) =>
    path === finance.landing
      ? (sectionActivity?.[financePath] ?? 0) + (sectionActivity?.[invoicePath] ?? 0)
      : (sectionActivity?.[path] ?? 0);
  const currentSection = inFinance ? finance.activity : activeNavItem?.path;
  const trackedSection = Boolean(
    currentSection && sectionActivity && Object.hasOwn(sectionActivity, currentSection),
  );
  useEffect(() => {
    if (!currentSection || !trackedSection) return;
    void verifySection({ data: { path: currentSection } })
      .then((saved) => {
        if (saved) void queryClient.invalidateQueries({ queryKey: sectionActivityKey });
      })
      .catch(() => undefined);
  }, [currentSection, trackedSection, verifySection, queryClient]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      window.location.assign("/auth");
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    setCollapsedGroups({});
  }, [menu]);

  useEffect(() => {
    if (soundEnabled && unreadCount > previousUnread.current && previousUnread.current > 0) {
      const AudioContextClass =
        window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        const audio = new AudioContextClass();
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.frequency.value = 660;
        gain.gain.setValueAtTime(0.0001, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.08, audio.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.24);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start();
        oscillator.stop(audio.currentTime + 0.25);
      }
    }
    previousUnread.current = unreadCount;
  }, [soundEnabled, unreadCount]);

  const setNotificationsCache = (update: (items: AdminNotification[]) => AdminNotification[]) => {
    queryClient.setQueryData<{ notifications: AdminNotification[] }>(
      ["admin", "notifications"],
      (current) => ({ notifications: update(current?.notifications ?? []) }),
    );
  };

  const readMutation = useMutation({
    mutationFn: (notificationId: string) => readNotification({ data: { notificationId } }),
    onSuccess: (_, notificationId) =>
      setNotificationsCache((items) =>
        items.map((item) => (item.id === notificationId ? { ...item, read: true } : item)),
      ),
  });
  const readAllMutation = useMutation({
    mutationFn: () => readAllNotifications(),
    onSuccess: () =>
      setNotificationsCache((items) => items.map((item) => ({ ...item, read: true }))),
  });
  const dismissMutation = useMutation({
    mutationFn: (notificationId: string) => removeNotification({ data: { notificationId } }),
    onSuccess: (_, notificationId) =>
      setNotificationsCache((items) => items.filter((item) => item.id !== notificationId)),
  });

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Close notifications when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        showNotifications &&
        !target.closest(".notification-panel") &&
        !target.closest(".notification-trigger")
      ) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showNotifications]);

  // Close notifications on page navigation
  useEffect(() => {
    setShowNotifications(false);
  }, [location.pathname]);

  return (
    <AdminAccessContext.Provider value={permissions}>
      <div className="admin-workspace relative flex h-dvh overflow-hidden bg-[#080f1e] text-slate-100">
        {sidebarOpen && (
          <button
            type="button"
            aria-label="Închide navigarea"
            tabIndex={-1}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside
          id="admin-sidebar"
          className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,88vw)] shrink-0 flex-col border-r border-white/10 bg-[#0b1424] bg-[radial-gradient(circle_at_0_0,rgba(163,123,255,.12),transparent_34%)] shadow-[16px_0_44px_rgba(0,0,0,.12)] transition-transform duration-300 ease-in-out lg:visible lg:static lg:w-56 lg:translate-x-0 xl:w-64 ${
            sidebarOpen ? "visible translate-x-0" : "invisible -translate-x-full"
          }`}
        >
          <div className="flex min-h-16 items-center justify-between gap-2 border-b border-white/10 px-3 xl:px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="/brand/music-box-universal-128.webp"
                alt=""
                width="44"
                height="44"
                className="h-11 w-11 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">Cutiuța Magică</p>
                <p className="text-[11px] font-medium text-amber-100/85">Control Manager Admin</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Închide meniul"
              className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-[#1e293b] lg:hidden"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav aria-label="Navigare administrare" className="flex-1 overflow-y-auto px-3 py-3">
            {visibleGroups.map((group) => {
              const hasActiveItem = group.items.some((item) => item.path === activeNavItem?.path);
              const collapsed =
                collapsedGroups[group.label] ??
                (!hasActiveItem &&
                  (menu === "active" ||
                    (menu === "standard" &&
                      ["Operațiuni", "Clienți și creștere", "Analiză și control"].includes(
                        group.label,
                      ))));
              return (
                <section key={group.label} className="mb-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedGroups((current) => ({
                        ...current,
                        [group.label]: !collapsed,
                      }))
                    }
                    className="mb-1.5 flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 transition hover:bg-white/5 hover:text-white"
                    aria-expanded={!collapsed}
                  >
                    {group.label}
                    {collapsed && (
                      <ActivityBadge
                        count={group.items.reduce((sum, item) => sum + badgeCount(item.path), 0)}
                      />
                    )}
                    <ChevronDown
                      className={`h-3 w-3 transition ${collapsed ? "-rotate-90" : ""}`}
                    />
                  </button>
                  {!collapsed && (
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const isActive = activeNavItem?.path === item.path;
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.path}
                            to={item.path}
                            className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 ${
                              isActive
                                ? "border-amber-200/25 bg-[linear-gradient(105deg,rgba(241,194,119,.17),rgba(164,125,233,.1))] text-white shadow-[inset_3px_0_0_#f4ce9f]"
                                : "border-transparent text-slate-300 hover:border-white/10 hover:bg-white/[.07] hover:text-white"
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 flex-shrink-0 ${isActive ? "text-amber-200" : "text-slate-400 group-hover:text-white"}`}
                            />
                            <span className="min-w-0 text-[13px] font-medium leading-5">
                              {item.label}
                            </span>
                            <ActivityBadge count={badgeCount(item.path)} />
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </nav>

          <div className="border-t border-white/10 px-4 py-3">
            <p className="text-xs font-medium text-slate-200">Cutiuța Magică</p>
            <p className="mt-1 text-[11px] text-slate-400">Automatizare Digitalizare Avyron</p>
          </div>
        </aside>

        {/* Main Content */}
        <div className="min-w-0 flex-1 flex flex-col overflow-hidden">
          {/* Header */}
          <header className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0c1627]/90 px-2.5 backdrop-blur-xl sm:px-4 xl:px-5">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Deschide meniul"
                aria-expanded={sidebarOpen}
                aria-controls="admin-sidebar"
                className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-300 hover:bg-[#1e293b] lg:hidden"
              >
                <Menu className="size-5" />
              </button>
              <img
                src="/brand/music-box-universal-128.webp"
                alt="Cutiuța Magică"
                width="32"
                height="32"
                className="size-8 shrink-0 object-contain lg:hidden"
              />
              <div className="hidden min-w-0 sm:block">
                <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-amber-200/70">
                  Cutiuța Magică / Administrare
                </p>
                <p className="truncate text-sm font-medium text-white">
                  {activeNavItem?.label ?? "Spațiu de lucru"}
                </p>
              </div>
              <div className="relative ml-3 hidden shrink-0 xl:block">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={navSearch}
                  onChange={(event) => setNavSearch(event.target.value)}
                  aria-label="Caută o secțiune administrativă"
                  placeholder="Caută o secțiune…"
                  className="w-60 rounded-xl border border-white/10 bg-white/[.05] py-2.5 pl-9 pr-3 text-xs text-slate-100 outline-none transition placeholder:text-slate-400 focus:border-amber-200/50"
                />
                {navSearch.trim() && (
                  <div className="absolute left-0 top-11 z-50 w-72 overflow-hidden rounded-xl border border-[#334155] bg-[#101a2b] p-1.5 shadow-2xl">
                    {visibleItems
                      .filter((item) =>
                        item.label
                          .toLocaleLowerCase("ro-RO")
                          .includes(navSearch.toLocaleLowerCase("ro-RO")),
                      )
                      .slice(0, 7)
                      .map((item) => (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setNavSearch("")}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-[#1E293B] hover:text-white"
                        >
                          <item.icon className="h-4 w-4 text-purple-400" />
                          {item.label}
                          <ActivityBadge count={badgeCount(item.path)} />
                        </Link>
                      ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5 xl:gap-3">
              <PwaInstallButton />
              {/* Notifications */}
              <div className="relative">
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  aria-label={unreadCount ? `Notificări, ${unreadCount} necitite` : "Notificări"}
                  aria-expanded={showNotifications}
                  aria-controls="admin-notification-panel"
                  className="notification-trigger relative grid size-10 shrink-0 place-items-center rounded-lg transition-colors hover:bg-[#1e293b]"
                >
                  <Bell className="w-5 h-5 text-slate-400" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
                      <span className="text-[10px] font-bold text-white">{unreadCount}</span>
                    </span>
                  )}
                </button>

                {/* Notification Panel - Fixed positioning for all pages */}
                {showNotifications && (
                  <div
                    id="admin-notification-panel"
                    role="region"
                    aria-label="Notificări administrative"
                    className="notification-panel fixed right-4 top-16 z-[100] flex max-h-[80vh] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-white/20 bg-[#172237]/85 shadow-[0_24px_70px_rgba(0,0,0,.4)] backdrop-blur-2xl md:top-16"
                  >
                    <div className="flex items-center justify-between p-4 border-b border-[#334155]">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-purple-400" />
                        <h3 className="text-sm font-semibold text-white">Notificări</h3>
                        {unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 bg-red-500/20 text-red-300 text-[10px] rounded-full font-medium">
                            {unreadCount} noi
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            saveDisplayPreference({ sound: !soundEnabled });
                          }}
                          className="rounded-md p-1.5 text-slate-400 transition hover:bg-[#334155] hover:text-white"
                          aria-label={soundEnabled ? "Oprește sunetele" : "Pornește sunetele"}
                          title={soundEnabled ? "Oprește sunetele" : "Pornește sunetele"}
                        >
                          {soundEnabled ? (
                            <Volume2 className="h-4 w-4" />
                          ) : (
                            <VolumeX className="h-4 w-4" />
                          )}
                        </button>
                        {unreadCount > 0 && (
                          <button
                            onClick={() => readAllMutation.mutate()}
                            className="text-xs text-purple-400 hover:text-purple-300 transition-colors"
                          >
                            Marchează citite
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="overflow-y-auto max-h-[60vh] divide-y divide-[#334155]/50">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center">
                          <Bell className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                          <p className="text-sm text-slate-400">Nicio notificare</p>
                        </div>
                      ) : (
                        notifications.map((notif) => (
                          <div
                            key={notif.id}
                            onClick={() => !notif.read && readMutation.mutate(notif.id)}
                            className={`p-3 hover:bg-[#0F172A]/50 transition-colors cursor-pointer ${
                              !notif.read ? "bg-purple-500/5 border-l-2 border-l-purple-500" : ""
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className="mt-0.5">
                                <NotificationIcon
                                  type={
                                    notif.severity === "success"
                                      ? "success"
                                      : notif.severity === "warning" ||
                                          notif.severity === "error" ||
                                          notif.severity === "critical"
                                        ? "alert"
                                        : notif.type
                                  }
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between">
                                  <p
                                    className={`text-xs font-medium ${!notif.read ? "text-white" : "text-slate-300"}`}
                                  >
                                    {notif.title}
                                  </p>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      dismissMutation.mutate(notif.id);
                                    }}
                                    aria-label={`Ascunde notificarea ${notif.title}`}
                                    className="p-0.5 rounded hover:bg-[#334155] text-slate-500 hover:text-slate-300"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                                <p className="text-[11px] text-slate-400 mt-0.5">{notif.message}</p>
                                {adminNotificationLink(notif.actionUrl) && (
                                  <a
                                    href={adminNotificationLink(notif.actionUrl)!}
                                    className="mt-2 inline-block text-xs font-medium text-amber-200 underline-offset-2 hover:underline"
                                    onClick={(event) => event.stopPropagation()}
                                  >
                                    Deschide →
                                  </a>
                                )}
                                <p className="text-[10px] text-slate-500 mt-1">
                                  {new Date(notif.createdAt).toLocaleString("ro-RO")}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="p-3 border-t border-[#334155] bg-[#0F172A]/50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="w-3.5 h-3.5 text-slate-500" />
                          <span className="text-[10px] text-slate-500">Alerte operaționale D1</span>
                        </div>
                        <Link
                          to="/admin/settings"
                          onClick={() => setShowNotifications(false)}
                          className="text-[10px] text-purple-400 hover:text-purple-300"
                        >
                          Configurează →
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex min-w-0 items-center gap-1 sm:gap-2">
                <span
                  title={adminName}
                  className="min-w-0 max-w-48 truncate text-xs font-medium text-slate-200 sm:text-sm"
                >
                  {adminName}
                </span>
                <button
                  onClick={handleLogout}
                  className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-400"
                  aria-label="Deconectare"
                  title="Deconectare"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main className="flex-1 overflow-y-auto bg-[radial-gradient(circle_at_92%_0%,rgba(116,93,162,.13),transparent_28%),linear-gradient(180deg,#0c1728,#0a1322)] admin-page-content p-3 pb-8 md:p-5">
            <div className="mx-auto w-full max-w-[1560px]">{children}</div>
          </main>
        </div>
      </div>
    </AdminAccessContext.Provider>
  );
}
