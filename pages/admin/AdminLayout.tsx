import React, { Suspense, useState, useMemo } from "react";
import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useRegion } from "@/contexts/RegionContext";
import {
  ChevronDown,
  LayoutDashboard,
  Package,
  ShoppingCart,
  Warehouse,
  Users,
  Settings,
  Menu,
  X,
  LogOut,
  ChevronLeft,
  AlertTriangle,
  Bell,
  Calendar,
  CalendarClock,
  LayoutGrid,
  DollarSign,
  Scan,
  UserSquare2,
  Sparkles,
  FileEdit,
  Sun,
  Moon,
  BarChart3,
  BookOpen,
  GraduationCap,
  Presentation,
  ClipboardList,
  KeyRound,
  TrendingUp,
  Phone,
  Activity,
  Wrench,
  MessageCircle,
  FileText,
  Workflow,
  Bot,
  UserCircle,
  Radar,
  Newspaper,
} from "lucide-react";
import useWhatsAppUnread from "@/hooks/useWhatsAppUnread";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../components/ThemeContext";
import { decryptName, decryptEmail } from "../../services/encryption";
import { ADMIN_NAV_ITEMS, NavItemConfig } from "@/types/roles";
import NotificationBell from "../../components/admin/notifications/NotificationBell";
import MyAlertsBell from "@/components/admin/notifications/MyAlertsBell";
import RegionSwitcher from "../../components/admin/RegionSwitcher";
import ChangePasswordModal from "../../components/admin/ChangePasswordModal";
import EmailHoldBanner from "../../components/admin/EmailHoldBanner";
import EmailHoldStatusChip from "../../components/admin/EmailHoldStatusChip";
import AutomationSendsStatusChip from "../../components/admin/AutomationSendsStatusChip";

// Map icon names to components
const iconMap: Record<string, React.ElementType> = {
  LayoutDashboard,
  UserSquare2,
  Sparkles,
  LayoutGrid,
  DollarSign,
  Package,
  ShoppingCart,
  Warehouse,
  Scan,
  Calendar,
  CalendarClock,
  Users,
  Settings,
  FileEdit,
  BarChart3,
  BookOpen,
  GraduationCap,
  Presentation,
  ClipboardList,
  TrendingUp,
  Phone,
  Activity,
  Wrench,
  Workflow,
  Radar,
};

// The WhatsApp pages, top to bottom as they show under the "WhatsApp" row.
const WHATSAPP_PAGES = [
  { to: "/admin/crm/whatsapp", label: "Inbox", Icon: MessageCircle },
  { to: "/admin/crm/whatsapp-templates", label: "Templates", Icon: FileText },
  { to: "/admin/crm/whatsapp-flows", label: "Flows", Icon: Workflow },
  { to: "/admin/crm/whatsapp-agent", label: "Agent", Icon: Bot },
  { to: "/admin/crm/whatsapp-profile", label: "Profile", Icon: UserCircle },
];

/**
 * The WhatsApp pages as one group: a "WhatsApp" row that opens and closes, with the five
 * pages under it and a live unread badge. Lives in the CRM section of the sidebar. The
 * unread total is driven by the shared useWhatsAppUnread hook.
 */
function WhatsAppNavLink({ onNavigate }: { onNavigate: () => void }) {
  const unread = useWhatsAppUnread();
  const { pathname } = useLocation();
  const isOnWhatsAppPage = pathname.startsWith("/admin/crm/whatsapp");
  // One row that opens and closes. It is open while one of its pages is open.
  const [isOpen, setIsOpen] = useState(isOnWhatsAppPage);
  React.useEffect(() => {
    if (isOnWhatsAppPage) setIsOpen(true);
  }, [isOnWhatsAppPage]);

  const pageLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isActive
      ? "bg-brand-primary text-white"
      : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary"
    }`;
  return (
    <div>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls="admin-nav-whatsapp"
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg font-medium text-left transition-colors ${isOnWhatsAppPage && !isOpen
          ? "bg-brand-primary text-white"
          : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary"
        }`}
      >
        <MessageCircle className="w-5 h-5" />
        <span className="flex-1">WhatsApp</span>
        {unread > 0 && (
          <span className="min-w-[1.25rem] px-1.5 py-0.5 rounded-full bg-green-500 text-white text-xs font-semibold text-center">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
        <ChevronDown aria-hidden="true" className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && (
        <div id="admin-nav-whatsapp" className="mt-1 ml-6 pl-3 space-y-1 border-l border-gray-200 dark:border-dark-border">
          {WHATSAPP_PAGES.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} onClick={onNavigate} className={pageLinkClass}>
              <Icon className="w-4 h-4" />
              <span className="flex-1">{label}</span>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

/** The Lifeline Blog studio, styled like the other nav items. */
function BlogNavLink({ onNavigate }: { onNavigate: () => void }) {
  return (
    <a
      href="/admin/blog"
      onClick={onNavigate}
      className="flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-colors text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary"
    >
      <Newspaper className="w-5 h-5" />
      Blog
    </a>
  );
}

// The CRM menu in six coloured groups (Dashboard stays on top, outside any group). A member is a menu path, or
// one of two special rows: "whatsapp" (the fold-out WhatsApp group) and "blog" (the Blog studio link).
// Class names are written out in full so Tailwind keeps them.
type NavMember = string;
type NavConfigRow = NavItemConfig | "whatsapp" | "blog";
const NAV_GROUPS: {
  id: string;
  label: string;
  members: NavMember[];
  header: string;
  dot: string;
  rail: string;
}[] = [
  { id: "people", label: "People", members: ["/admin/crm/contacts", "/admin/enrollments", "/admin/crm", "/admin/crm/ask"],
    header: "text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/10 hover:bg-blue-100 dark:hover:bg-blue-500/20", dot: "bg-blue-500", rail: "border-blue-300 dark:border-blue-500/40" },
  { id: "messaging", label: "Messaging", members: ["/admin/crm/campaigns", "/admin/crm/automations", "whatsapp"],
    header: "text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-500/10 hover:bg-green-100 dark:hover:bg-green-500/20", dot: "bg-green-500", rail: "border-green-300 dark:border-green-500/40" },
  { id: "programs", label: "Programs & Events", members: ["/admin/programs-admin", "/admin/workshops-admin", "/admin/scheduling/care-partners", "/admin/schedules"],
    header: "text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-500/10 hover:bg-purple-100 dark:hover:bg-purple-500/20", dot: "bg-purple-500", rail: "border-purple-300 dark:border-purple-500/40" },
  { id: "store", label: "Store", members: ["/admin/orders", "/admin/products", "/admin/inventory", "/admin/pricing"],
    header: "text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/10 hover:bg-orange-100 dark:hover:bg-orange-500/20", dot: "bg-orange-500", rail: "border-orange-300 dark:border-orange-500/40" },
  { id: "website", label: "Website", members: ["/admin/site-content", "blog", "/admin/crm/analytics"],
    header: "text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/10 hover:bg-teal-100 dark:hover:bg-teal-500/20", dot: "bg-teal-500", rail: "border-teal-300 dark:border-teal-500/40" },
  { id: "admin", label: "Admin", members: ["/admin/users", "/admin/settings"],
    header: "text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-500/10 hover:bg-gray-200 dark:hover:bg-gray-500/20", dot: "bg-gray-500", rail: "border-gray-300 dark:border-gray-500/40" },
];

function foldKey(uid: string | undefined, groupId: string) {
  return `admin-nav-fold:${uid ?? "anon"}:${groupId}`;
}

/** One coloured group: a header that folds it. Open by default; the group with the current page is always open. */
function NavGroupSection({
  uid, group, containsActive, children,
}: {
  uid: string | undefined;
  group: (typeof NAV_GROUPS)[number];
  containsActive: boolean;
  children: React.ReactNode;
}) {
  const [closed, setClosed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(foldKey(uid, group.id)) === "closed";
    } catch {
      return false;
    }
  });
  const isOpen = containsActive || !closed;
  const toggle = () => {
    const next = !isOpen;
    setClosed(!next);
    try {
      localStorage.setItem(foldKey(uid, group.id), next ? "open" : "closed");
    } catch {
      /* storage blocked: the fold still works for this visit */
    }
  };
  return (
    <div className="pt-2">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-controls={`admin-nav-group-${group.id}`}
        className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wide text-left transition-colors ${group.header}`}
      >
        <span aria-hidden="true" className={`w-2 h-2 rounded-full ${group.dot}`} />
        <span className="flex-1">{group.label}</span>
        <ChevronDown aria-hidden="true" className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && (
        <div id={`admin-nav-group-${group.id}`} className={`mt-1 ml-2 pl-2 space-y-1 border-l-2 ${group.rail}`}>
          {children}
        </div>
      )}
    </div>
  );
}

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const { user, userProfile, signOut, hasAnyAdminRole, hasAnyPermission, roleLabel, isSuperAdmin, hasPasswordProvider, loading } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { activeRegion } = useRegion();
  const navigate = useNavigate();

  // Filter nav items based on user's permissions (and staging mode)
  const isStaging = import.meta.env.VITE_STAGING_MODE === 'true';
  const stagingPaths = new Set(['/admin', '/admin/crm', '/admin/crm/contacts', '/admin/crm/ask', '/admin/crm/analytics', '/admin/crm/playbook', '/admin/lp-conversions', '/admin/products', '/admin/orders', '/admin/inventory', '/admin/scan-inventory', '/admin/settings', '/admin/enrollments']);

  const visibleNavItems = useMemo(() => {
    return ADMIN_NAV_ITEMS.filter((item: NavItemConfig) => {
      if (!hasAnyPermission(item.requiredPermissions)) return false;
      if (isStaging && !stagingPaths.has(item.path)) return false;
      return true;
    });
  }, [hasAnyPermission, isStaging]);

  // The WhatsApp group shows for whoever sees Contacts, as before. The Blog studio shows for blog.manage
  // (a separate app, so its link is a full page load). Dashboard stays on top; every other visible item goes
  // into its group. Ruling: an item no group lists falls into Admin. A group with nothing visible is hidden.
  const canManageBlog = hasAnyPermission(["blog.manage"]);
  const showWhatsApp = visibleNavItems.some((item) => item.path === "/admin/crm/contacts");
  const dashboardItem = visibleNavItems.find((item) => item.path === "/admin");
  const listedPaths = new Set(NAV_GROUPS.flatMap((g) => g.members));
  const navSections = NAV_GROUPS.map((group) => {
    const rows: (NavConfigRow)[] = [];
    for (const member of group.members) {
      if (member === "whatsapp") {
        if (showWhatsApp) rows.push("whatsapp");
      } else if (member === "blog") {
        if (canManageBlog) rows.push("blog");
      } else {
        const item = visibleNavItems.find((i) => i.path === member);
        if (item) rows.push(item);
      }
    }
    if (group.id === "admin") {
      rows.push(...visibleNavItems.filter((i) => i.path !== "/admin" && !listedPaths.has(i.path)));
    }
    return { group, rows };
  }).filter((section) => section.rows.length > 0);

  const { pathname } = useLocation();
  const rowIsActive = (row: NavConfigRow) => {
    if (row === "whatsapp") return pathname.startsWith("/admin/crm/whatsapp");
    if (row === "blog") return false;
    return row.exact ? pathname === row.path : pathname === row.path || pathname.startsWith(`${row.path}/`);
  };
  const renderNavItem = (item: NavItemConfig) => {
    const IconComponent = iconMap[item.iconName] || LayoutDashboard;
    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.exact}
        onClick={() => setSidebarOpen(false)}
        className={({ isActive }) =>
          `flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-colors ${isActive
            ? "bg-brand-primary text-white"
            : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary"
          }`
        }
      >
        <IconComponent className="w-5 h-5" />
        {item.label}
      </NavLink>
    );
  };

  // Redirect to admin login if not authenticated
  React.useEffect(() => {
    if (!loading && !user) {
      navigate("/admin/login");
    }
  }, [user, loading, navigate]);

  // Show loading while checking auth
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-dark-bg">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Not logged in - redirect to login
  if (!user) {
    return null;
  }

  // Logged in but no admin role - access denied
  if (!hasAnyAdminRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-dark-bg">
        <div className="text-center max-w-md px-4">
          <AlertTriangle className="w-16 h-16 text-amber-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Access Denied
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mb-2">
            You're signed in as: <span className="font-semibold">{decryptName(userProfile?.name) || decryptEmail(userProfile?.email) || user?.email || user?.phoneNumber}</span>
          </p>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            This account doesn't have admin privileges.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={async () => {
                await signOut();
                navigate("/admin/login");
              }}
              className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90"
            >
              Sign in as Admin
            </button>
            <button
              onClick={() => navigate("/")}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              Go Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-dark-bg">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-dark-bgSecondary shadow-lg
                   transform transition-transform lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
            <NavLink to="/admin" className="flex items-center gap-2">
              <img
                src="/logo-dark.png"
                alt="Lifeline"
                className="h-8 dark:hidden"
              />
              <img
                src="/logo.png"
                alt="Lifeline"
                className="h-8 hidden dark:block"
              />
            </NavLink>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {dashboardItem && renderNavItem(dashboardItem)}
            {navSections.map(({ group, rows }) => (
              <NavGroupSection
                key={group.id}
                uid={user?.uid}
                group={group}
                containsActive={rows.some((row) => rowIsActive(row))}
              >
                {rows.map((row) =>
                  row === "whatsapp" ? (
                    <WhatsAppNavLink key="whatsapp" onNavigate={() => setSidebarOpen(false)} />
                  ) : row === "blog" ? (
                    <BlogNavLink key="blog" onNavigate={() => setSidebarOpen(false)} />
                  ) : (
                    renderNavItem(row)
                  )
                )}
              </NavGroupSection>
            ))}
          </nav>

          {/* User Info */}
          <div className="p-4 border-t border-gray-200 dark:border-dark-border">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-brand-primary/10 rounded-full flex items-center justify-center">
                <span className="text-brand-primary font-semibold">
                  {decryptName(userProfile?.name)?.charAt(0) || "U"}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 dark:text-white truncate">
                  {decryptName(userProfile?.name) || user?.email?.split('@')[0] || "User"}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {roleLabel}
                </p>
              </div>
            </div>
            <div className="space-y-1">
              {hasPasswordProvider && (
                <button
                  onClick={() => setShowChangePassword(true)}
                  className="w-full flex items-center gap-2 px-4 py-2 text-gray-600 dark:text-gray-400
                           hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                >
                  <KeyRound className="w-4 h-4" />
                  Change Password
                </button>
              )}
              <button
                onClick={() => signOut()}
                className="w-full flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50
                         dark:hover:bg-red-900/20 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={showChangePassword}
        onClose={() => setShowChangePassword(false)}
      />

      {/* Main Content */}
      <div className="lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white dark:bg-dark-bgSecondary shadow-sm">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg"
              >
                <Menu className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
              <NavLink
                to="/"
                className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-brand-primary"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="text-sm">Back to Site</span>
              </NavLink>
            </div>

            <div className="flex items-center gap-4">
              {/* Email Hold Status */}
              <EmailHoldStatusChip />

              {/* Automation Sends Kill-switch */}
              <AutomationSendsStatusChip />

              {/* Region Switcher */}
              <RegionSwitcher />

              {/* Notifications */}
              <NotificationBell />
              {hasAnyPermission(["leads.view"]) && <MyAlertsBell />}

              {/* Dark Mode Toggle */}
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bgTertiary transition-colors"
              >
                {isDark ? <Sun className="w-5 h-5 text-yellow-500" /> : <Moon className="w-5 h-5 text-gray-600" />}
              </button>

              {/* POS Link - Hidden until e-commerce testing is complete */}
              {/* <NavLink
                to="/pos/internal-scan"
                className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm font-medium
                         hover:bg-opacity-90 transition-colors"
              >
                Open POS
              </NavLink> */}
            </div>
          </div>
        </header>

        {/* Edge-to-edge kill-switch banner sits ABOVE the padded main so it
            spans the full width of the content area, not the 24px-inset card. */}
        <EmailHoldBanner />

        {/* Page Content */}
        <main className="p-6">
          {/* Each admin page is its own file: the menu stays while it loads. */}
          <Suspense fallback={<div className="flex justify-center py-24" role="status" aria-label="Loading"><div className="w-10 h-10 border-4 border-brand-primary border-t-transparent rounded-full animate-spin" /></div>}>
            <Outlet key={activeRegion} />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
