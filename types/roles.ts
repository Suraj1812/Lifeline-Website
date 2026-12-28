// Region access control for India market separation
export type RegionAccess = 'india' | 'global' | 'all';

// Admin role types - a user can have multiple roles simultaneously
export type AdminRole =
  | "superadmin"
  | "orders_management"
  | "leads_management"
  | "site_admin"
  | "inventory_management"
  | "india_ops";

// Granular permission strings
export type Permission =
  // Dashboard
  | "dashboard.view"
  // Orders
  | "orders.view"
  | "orders.create"
  | "orders.update"
  | "orders.delete"
  | "pos.access"
  | "payments.charge"
  // CRM / Leads
  | "leads.view"
  | "leads.create"
  | "leads.update"
  | "leads.delete"
  | "pipeline.manage"
  | "tags.manage"
  | "automations.manage"
  | "email_templates.manage"
  | "crm_settings.manage"
  // Enrollments
  | "enrollments.view"
  | "enrollments.create"
  // Site Admin
  | "programs.manage"
  | "forms.manage"
  | "pricing.manage"
  | "schedules.manage"
  | "scheduling.view"
  | "scheduling.manage"
  | "bookings.view"
  | "bookings.manage"
  | "settings.manage"
  // Workshops
  | "workshops.manage"
  // Lifeline Blog studio
  | "blog.manage"
  // Site Content CMS
  | "site_content.view"
  | "site_content.edit"
  | "site_content.settings.manage"
  | "site_content.hero.manage"
  | "site_content.testimonials.manage"
  | "site_content.faqs.manage"
  | "site_content.health_areas.manage"
  | "site_content.health_conditions.manage"
  | "site_content.videos.manage"
  | "site_content.navigation.manage"
  | "site_content.pages.manage"
  | "site_content.features.manage"
  | "site_content.policies.manage"
  | "site_content.seo.manage"
  | "site_content.version_history.view"
  // Inventory
  | "inventory.view"
  | "inventory.update"
  | "products.view"
  | "products.create"
  | "products.update"
  | "products.delete"
  | "scan_inventory.access"
  // Users (superadmin only)
  | "users.view"
  | "users.manage_roles";

// Role-to-permissions mapping
export const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  superadmin: [], // Special: gets ALL permissions
  orders_management: [
    "dashboard.view",
    "orders.view",
    "orders.create",
    "orders.update",
    "orders.delete",
    "pos.access",
    "payments.charge",
  ],
  leads_management: [
    "dashboard.view",
    "leads.view",
    "leads.create",
    "leads.update",
    "leads.delete",
    "pipeline.manage",
    "tags.manage",
    "automations.manage",
    "email_templates.manage",
    "crm_settings.manage",
    "forms.manage",
  ],
  site_admin: [
    "dashboard.view",
    "programs.manage",
    "enrollments.view",
    "enrollments.create",
    "workshops.manage",
    "pricing.manage",
    "schedules.manage",
    "scheduling.view",
    "scheduling.manage",
    "bookings.view",
    "bookings.manage",
    "settings.manage",
    // Site Content CMS
    "site_content.view",
    "site_content.edit",
    "site_content.settings.manage",
    "site_content.hero.manage",
    "site_content.testimonials.manage",
    "site_content.faqs.manage",
    "site_content.health_areas.manage",
    "site_content.health_conditions.manage",
    "site_content.videos.manage",
    "site_content.navigation.manage",
    "site_content.pages.manage",
    "site_content.features.manage",
    "site_content.policies.manage",
    "site_content.seo.manage",
    "site_content.version_history.view",
    "blog.manage",
  ],
  inventory_management: [
    "dashboard.view",
    "inventory.view",
    "inventory.update",
    "products.view",
    "products.create",
    "products.update",
    "products.delete",
    "scan_inventory.access",
  ],
  india_ops: [
    "dashboard.view",
    "leads.view",
    "leads.create",
    "leads.update",
    "enrollments.view",
    "enrollments.create",
  ],
};

// All possible permissions (used to grant superadmin everything)
export const ALL_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "orders.view",
  "orders.create",
  "orders.update",
  "orders.delete",
  "pos.access",
  "payments.charge",
  "leads.view",
  "leads.create",
  "leads.update",
  "leads.delete",
  "pipeline.manage",
  "tags.manage",
  "automations.manage",
  "email_templates.manage",
  "crm_settings.manage",
  "enrollments.view",
  "enrollments.create",
  "programs.manage",
  "workshops.manage",
  "forms.manage",
  "pricing.manage",
  "schedules.manage",
  "scheduling.view",
  "scheduling.manage",
  "bookings.view",
  "bookings.manage",
  "settings.manage",
  // Site Content CMS
  "site_content.view",
  "site_content.edit",
  "site_content.settings.manage",
  "site_content.hero.manage",
  "site_content.testimonials.manage",
  "site_content.faqs.manage",
  "site_content.health_areas.manage",
  "site_content.health_conditions.manage",
  "site_content.videos.manage",
  "site_content.navigation.manage",
  "site_content.pages.manage",
  "site_content.features.manage",
  "site_content.policies.manage",
  "site_content.seo.manage",
  "site_content.version_history.view",
  "blog.manage",
  // Inventory
  "inventory.view",
  "inventory.update",
  "products.view",
  "products.create",
  "products.update",
  "products.delete",
  "scan_inventory.access",
  "users.view",
  "users.manage_roles",
];

// Human-readable labels
export const ROLE_LABELS: Record<AdminRole, string> = {
  superadmin: "Super Admin",
  orders_management: "Orders Management",
  leads_management: "Leads Management",
  site_admin: "Site Admin",
  inventory_management: "Inventory Management",
  india_ops: "India Operations",
};

export const ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  superadmin: "Full access to everything. Can manage user roles.",
  orders_management: "Orders, order details, POS operations.",
  leads_management: "CRM leads, pipeline, tags, automations, email templates.",
  site_admin: "Programs, pricing, schedules, site settings, blog.",
  inventory_management: "Inventory, scan inventory, products management.",
  india_ops: "India CRM leads and enrollment management only.",
};

// Role badge colors for UI
export const ROLE_COLORS: Record<AdminRole, { bg: string; text: string; darkBg: string; darkText: string }> = {
  superadmin: { bg: "bg-purple-100", text: "text-purple-700", darkBg: "dark:bg-purple-900/30", darkText: "dark:text-purple-300" },
  orders_management: { bg: "bg-blue-100", text: "text-blue-700", darkBg: "dark:bg-blue-900/30", darkText: "dark:text-blue-300" },
  leads_management: { bg: "bg-green-100", text: "text-green-700", darkBg: "dark:bg-green-900/30", darkText: "dark:text-green-300" },
  site_admin: { bg: "bg-amber-100", text: "text-amber-700", darkBg: "dark:bg-amber-900/30", darkText: "dark:text-amber-300" },
  inventory_management: { bg: "bg-teal-100", text: "text-teal-700", darkBg: "dark:bg-teal-900/30", darkText: "dark:text-teal-300" },
  india_ops: { bg: "bg-orange-100", text: "text-orange-700", darkBg: "dark:bg-orange-900/30", darkText: "dark:text-orange-300" },
};

// Navigation item config with required permissions
export interface NavItemConfig {
  path: string;
  label: string;
  iconName: string;
  requiredPermissions: Permission[];
  exact?: boolean;
}

export const ADMIN_NAV_ITEMS: NavItemConfig[] = [
  { path: "/admin", label: "Dashboard", iconName: "LayoutDashboard", requiredPermissions: ["dashboard.view"], exact: true },
  // One Record (4 Nov 2026): Contacts first, then Ask Welly, then Status. Contacts is not `exact`, so it stays
  // highlighted on a contact page (/admin/crm/contacts/:id); Status stays exact so it lights up only on /admin/crm.
  { path: "/admin/crm/contacts", label: "Contacts", iconName: "UserSquare2", requiredPermissions: ["leads.view"] },
  { path: "/admin/crm/ask", label: "Ask Welly", iconName: "Sparkles", requiredPermissions: ["leads.view"] },
  { path: "/admin/crm", label: "Status", iconName: "Activity", requiredPermissions: ["leads.view"], exact: true },
  { path: "/admin/enrollments", label: "Enrollments", iconName: "GraduationCap", requiredPermissions: ["enrollments.view"] },
  { path: "/admin/crm/campaigns", label: "Campaigns", iconName: "Send", requiredPermissions: ["email_templates.manage"], exact: true },
  { path: "/admin/crm/automations", label: "Automations", iconName: "Workflow", requiredPermissions: ["automations.manage"] },
  { path: "/admin/crm/analytics", label: "Analytics", iconName: "BarChart3", requiredPermissions: ["leads.view"], exact: true },
  { path: "/admin/programs-admin", label: "Programs", iconName: "LayoutGrid", requiredPermissions: ["programs.manage"] },
  { path: "/admin/workshops-admin", label: "Workshops", iconName: "Presentation", requiredPermissions: ["workshops.manage"] },
  { path: "/admin/site-content", label: "Site Content", iconName: "FileEdit", requiredPermissions: ["site_content.view"] },
  { path: "/admin/pricing", label: "Pricing", iconName: "DollarSign", requiredPermissions: ["pricing.manage"] },
  { path: "/admin/products", label: "Products", iconName: "Package", requiredPermissions: ["products.view"] },
  { path: "/admin/orders", label: "Orders", iconName: "ShoppingCart", requiredPermissions: ["orders.view"] },
  { path: "/admin/inventory", label: "Inventory", iconName: "Warehouse", requiredPermissions: ["inventory.view"] },
  { path: "/admin/scheduling/care-partners", label: "CP Scheduling", iconName: "Users", requiredPermissions: ["scheduling.manage"] },
  { path: "/admin/schedules", label: "Schedules", iconName: "Calendar", requiredPermissions: ["schedules.manage"] },
  { path: "/admin/users", label: "Users", iconName: "Users", requiredPermissions: ["users.view"] },
  { path: "/admin/settings", label: "Settings", iconName: "Settings", requiredPermissions: ["settings.manage"] },
];
