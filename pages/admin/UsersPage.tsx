import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Users,
    Search,
    Shield,
    ShieldCheck,
    Crown,
    User,
    Loader,
    AlertCircle,
    CheckCircle,
    X,
    RefreshCw,
    Info,
    AlertTriangle,
    Star,
    Mail,
    UserPlus,
    Clock,
    Trash2,
    Globe,
    MapPin,
} from "lucide-react";
import { User as UserType, apiRequest } from "../../services/api";
import { firestoreUsersApi } from "../../services/firestoreUsers";
import {
    getAllWebsiteAdmins,
    setWebsiteAdminRoles,
    removeWebsiteAdminRole,
    WebsiteAdmin,
    AdminInvite,
    createAdminInvite,
    getAllInvites,
    cancelInvite,
} from "../../services/firestoreWebsiteAdmins";
import { useAuth } from "../../contexts/AuthContext";
import { AdminRole, ROLE_LABELS, ROLE_DESCRIPTIONS, ROLE_COLORS, RegionAccess } from "@/types/roles";

// Default super admin email (hardcoded in AuthContext)
const DEFAULT_SUPER_ADMIN_EMAIL: string = import.meta.env.VITE_OWNER_EMAIL || "not-set";

// All assignable roles (excluding superadmin which requires confirmation)
const ASSIGNABLE_ROLES: AdminRole[] = [
    "orders_management",
    "leads_management",
    "site_admin",
    "inventory_management",
    "india_ops",
];

export default function UsersPage() {
    const { user: currentUser, isSuperAdmin } = useAuth();
    const [users, setUsers] = useState<UserType[]>([]);
    const [websiteAdmins, setWebsiteAdmins] = useState<WebsiteAdmin[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [roleFilter, setRoleFilter] = useState<string>("all");
    const [showRoleModal, setShowRoleModal] = useState(false);
    const [selectedAdmin, setSelectedAdmin] = useState<WebsiteAdmin | null>(null);
    const [pendingRoles, setPendingRoles] = useState<AdminRole[]>([]);
    const [pendingRegionAccess, setPendingRegionAccess] = useState<RegionAccess | undefined>(undefined);
    const [updatingRole, setUpdatingRole] = useState(false);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<"users" | "websiteAdmins">("websiteAdmins");

    // Invite modal state
    const [showInviteModal, setShowInviteModal] = useState(false);
    const [inviteEmail, setInviteEmail] = useState("");
    const [inviteRoles, setInviteRoles] = useState<AdminRole[]>([]);
    const [inviteMessage, setInviteMessage] = useState("");
    const [sendingInvite, setSendingInvite] = useState(false);
    const [pendingInvites, setPendingInvites] = useState<AdminInvite[]>([]);

    // Confirmation modal state
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [confirmAction, setConfirmAction] = useState<{
        admin: WebsiteAdmin;
        newRoles: AdminRole[];
    } | null>(null);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            setError(null);
            const [usersData, adminsData, invitesData] = await Promise.all([
                firestoreUsersApi.list(),
                getAllWebsiteAdmins(),
                isSuperAdmin ? getAllInvites() : Promise.resolve([]),
            ]);
            setUsers(usersData?.users || []);
            setWebsiteAdmins(adminsData || []);
            setPendingInvites(invitesData.filter(i => i.status === "pending"));
        } catch (err: any) {
            console.error("Failed to fetch data:", err);
            setError("Unable to load data. Please wait a moment and try again.");
        } finally {
            setLoading(false);
        }
    };

    // Open role edit modal for an admin
    const openRoleEditor = (admin: WebsiteAdmin) => {
        setSelectedAdmin(admin);
        setPendingRoles([...admin.roles]);
        setPendingRegionAccess(admin.regionAccess);
        setShowRoleModal(true);
    };

    // Toggle a role in the pending roles
    const toggleRole = (role: AdminRole) => {
        setPendingRoles((prev) => {
            const newRoles = prev.includes(role)
                ? prev.filter((r) => r !== role)
                : [...prev, role];
            // Auto-set region to 'india' when india_ops is toggled on
            if (role === "india_ops" && newRoles.includes("india_ops")) {
                setPendingRegionAccess("india");
            }
            return newRoles;
        });
    };

    // Save roles with confirmation
    const saveRoles = () => {
        if (!selectedAdmin || !currentUser) return;

        // Check if superadmin is being added/removed - show confirmation
        const hadSuperAdmin = selectedAdmin.roles.includes("superadmin");
        const hasSuperAdmin = pendingRoles.includes("superadmin");
        const rolesChanged = JSON.stringify([...selectedAdmin.roles].sort()) !== JSON.stringify([...pendingRoles].sort());
        const regionChanged = pendingRegionAccess !== selectedAdmin.regionAccess;

        if (!rolesChanged && !regionChanged) {
            setShowRoleModal(false);
            return;
        }

        if (hadSuperAdmin !== hasSuperAdmin || pendingRoles.length === 0) {
            // Show confirmation for significant changes
            setConfirmAction({ admin: selectedAdmin, newRoles: pendingRoles });
            setShowConfirmModal(true);
        } else {
            executeRoleChange(selectedAdmin, pendingRoles);
        }
    };

    const executeRoleChange = async (admin: WebsiteAdmin, newRoles: AdminRole[]) => {
        if (!currentUser) return;

        try {
            setUpdatingRole(true);
            setError(null);

            // Use the admin-access API endpoint for atomic update (roles + regionAccess + claims)
            const body: Record<string, unknown> = { uid: admin.uid };
            const rolesChanged = JSON.stringify([...admin.roles].sort()) !== JSON.stringify([...newRoles].sort());
            const regionChanged = pendingRegionAccess !== admin.regionAccess;

            if (rolesChanged) body.roles = newRoles;
            if (regionChanged && pendingRegionAccess) body.regionAccess = pendingRegionAccess;

            if (rolesChanged || regionChanged) {
                await apiRequest('/admin-access/update-admin-access', {
                    method: 'POST',
                    body,
                    requireAuth: true,
                });
            }

            // Update local state
            setWebsiteAdmins((prev) =>
                prev.map((a) => a.uid === admin.uid ? {
                    ...a,
                    roles: newRoles,
                    ...(regionChanged && pendingRegionAccess ? { regionAccess: pendingRegionAccess } : {}),
                } : a)
            );

            setSuccessMessage(
                newRoles.length === 0
                    ? "All roles removed successfully!"
                    : `Admin access updated successfully!`
            );
            setShowRoleModal(false);
            setShowConfirmModal(false);
            setConfirmAction(null);
            setSelectedAdmin(null);
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err: unknown) {
            console.error("Failed to update admin access:", err);
            // The server keeps its own list of who may manage admins, whatever roles this page shows.
            const serverError = err instanceof Error ? err.message : "";
            if (serverError === "not_an_admin_manager" || serverError === "admin_management_not_configured") {
                setError(serverError === "not_an_admin_manager"
                    ? "Your account is not allowed to manage admins. Ask the Security Officer."
                    : "Admin management is not set up on the server yet.");
                // The change cannot go ahead, and the open modals dim the error banner behind them.
                setShowRoleModal(false);
                setShowConfirmModal(false);
                setConfirmAction(null);
                setSelectedAdmin(null);
            } else {
                setError("Failed to update admin access. Please try again.");
            }
        } finally {
            setUpdatingRole(false);
        }
    };

    const handleAppRoleChange = async (userId: string, newRole: string) => {
        if (!currentUser) return;

        try {
            setUpdatingRole(true);
            setError(null);
            await firestoreUsersApi.updateRole(userId, newRole, currentUser.uid);
            setUsers(users.map(u => u.id === userId ? { ...u, role: newRole as any } : u));
            setSuccessMessage(`User role updated to ${newRole} successfully!`);
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err: any) {
            console.error("Failed to update role:", err);
            setError("Failed to update user role.");
        } finally {
            setUpdatingRole(false);
        }
    };

    const handleSendInvite = async () => {
        if (!currentUser || !inviteEmail.trim() || inviteRoles.length === 0) return;

        try {
            setSendingInvite(true);
            setError(null);

            // Check if email is already an admin
            const existingAdmin = websiteAdmins.find(
                a => a.email.toLowerCase() === inviteEmail.toLowerCase().trim()
            );
            if (existingAdmin && existingAdmin.roles.length > 0) {
                setError("This email already has admin roles assigned.");
                setSendingInvite(false);
                return;
            }

            // Check if there's already a pending invite for this email
            const existingInvite = pendingInvites.find(
                i => i.email.toLowerCase() === inviteEmail.toLowerCase().trim()
            );
            if (existingInvite) {
                setError("There is already a pending invite for this email.");
                setSendingInvite(false);
                return;
            }

            // Create Firebase Auth account for the invited user
            const token = currentUser ? await currentUser.getIdToken() : null;
            const apiUrl = import.meta.env.VITE_API_URL || "/api";

            const createAccountRes = await fetch(`${apiUrl}/users/create-invite-account`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify({ email: inviteEmail.trim() }),
            });

            const accountResult = await createAccountRes.json();
            if (!createAccountRes.ok) {
                // The server keeps its own list of who may invite admins, whatever roles this page shows.
                if (accountResult.error === "not_an_inviter" || accountResult.error === "invites_not_configured") {
                    setError(accountResult.error === "not_an_inviter"
                        ? "Your account is not allowed to invite admins. Ask the Security Officer."
                        : "Admin invites are not set up on the server yet.");
                    // The invite cannot go ahead, and the open modal dims the error banner behind it.
                    setShowInviteModal(false);
                } else {
                    setError(accountResult.error || "Failed to create account for invited user.");
                }
                setSendingInvite(false);
                return;
            }

            // Create the invite document
            const inviteRegionAccess = inviteRoles.includes("india_ops") ? 'india' as const : undefined;
            const invite = await createAdminInvite(
                inviteEmail.trim(),
                inviteRoles,
                currentUser.uid,
                inviteMessage.trim() || undefined,
                inviteRegionAccess
            );

            if (!invite) {
                setError("Failed to create invite. Please try again.");
                setSendingInvite(false);
                return;
            }

            // Send invitation email with credentials
            const roleLabels = inviteRoles.map(r => ROLE_LABELS[r]).join(", ");
            const loginUrl = "https://atlifeline.org/admin/login";

            // An account that already existed keeps its own password: the server does not
            // change it and returns none, so there is no temporary password to send.
            const hasNewPassword = !accountResult.alreadyExists && !!accountResult.password;
            const credentialsText = hasNewPassword
                ? `Your login credentials:\nEmail: ${inviteEmail.trim()}\nTemporary Password: ${accountResult.password}`
                : `You already have an account with this email address:\nEmail: ${inviteEmail.trim()}`;
            const passwordText = hasNewPassword
                ? `Once logged in, we recommend you reset your password via the "Forgot Password" option.`
                : `Sign in with your existing password. If you do not remember it, use the "Forgot Password" option on the login page.`;

            const emailBody = `You've been invited as an admin on Lifeline Wellness Institute.

Assigned roles: ${roleLabels}

${inviteMessage.trim() ? `Message from the admin:\n${inviteMessage.trim()}\n\n` : ""}${credentialsText}

Please log in at:
${loginUrl}

${passwordText}

— The Lifeline Team`;

            // Send invitation email via the transactional endpoint. /email/send defaults
            // to the "marketing" category, which fail-closes for recipients with no CRM
            // lead record (i.e. every new admin), so it must not be used for invites.
            const sendEmailRes = await fetch(`${apiUrl}/users/send-invite-email`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify({
                    to: inviteEmail.trim(),
                    subject: "You've been invited as an admin on Lifeline",
                    body: emailBody,
                }),
            });

            if (!sendEmailRes.ok) {
                // Roll back the just-created invite so no misleading "Pending" row is left
                // for a recipient who never received credentials.
                const sendResult = await sendEmailRes.json().catch(() => ({}));
                await cancelInvite(invite.id);
                setError(sendResult.error || "Invite created but the email failed to send. Please try again.");
                setSendingInvite(false);
                return;
            }

            // Update local state
            setPendingInvites(prev => [...prev, invite]);
            setSuccessMessage(`Invitation sent to ${inviteEmail.trim()}`);
            setShowInviteModal(false);
            setInviteEmail("");
            setInviteRoles([]);
            setInviteMessage("");
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err: any) {
            console.error("Failed to send invite:", err);
            setError("Failed to send invitation. Please try again.");
        } finally {
            setSendingInvite(false);
        }
    };

    const handleCancelInvite = async (inviteId: string) => {
        try {
            const success = await cancelInvite(inviteId);
            if (success) {
                setPendingInvites(prev => prev.filter(i => i.id !== inviteId));
                setSuccessMessage("Invite revoked successfully.");
                setTimeout(() => setSuccessMessage(null), 3000);
            } else {
                setError("Failed to revoke invite.");
            }
        } catch (err) {
            console.error("Failed to cancel invite:", err);
            setError("Failed to revoke invite.");
        }
    };

    const [showDeleteConfirm, setShowDeleteConfirm] = useState<WebsiteAdmin | null>(null);
    const [deletingAdmin, setDeletingAdmin] = useState(false);

    const handleDeleteAdmin = async (admin: WebsiteAdmin) => {
        if (!currentUser) return;

        try {
            setDeletingAdmin(true);
            setError(null);

            const token = currentUser ? await currentUser.getIdToken() : null;
            const apiUrl = import.meta.env.VITE_API_URL || "/api";

            const res = await fetch(`${apiUrl}/users/admin/${admin.uid}`, {
                method: "DELETE",
                headers: {
                    "Content-Type": "application/json",
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
            });

            const result = await res.json();
            if (!res.ok) {
                setError(result.error || "Failed to delete admin.");
                return;
            }

            // Remove from local state
            setWebsiteAdmins(prev => prev.filter(a => a.uid !== admin.uid));
            setShowDeleteConfirm(null);
            setSuccessMessage(`Admin ${admin.email} deleted successfully.`);
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err: any) {
            console.error("Failed to delete admin:", err);
            setError("Failed to delete admin. Please try again.");
        } finally {
            setDeletingAdmin(false);
        }
    };

    const toggleInviteRole = (role: AdminRole) => {
        setInviteRoles(prev => {
            const newRoles = prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role];
            return newRoles;
        });
    };

    const getRoleBadgeClasses = (role: AdminRole) => {
        // Firestore docs can carry role strings outside the known AdminRole set
        // (e.g. leftover test data) — fall back to a neutral badge instead of crashing.
        const colors = ROLE_COLORS[role];
        if (!colors) {
            return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
        }
        return `${colors.bg} ${colors.text} ${colors.darkBg} ${colors.darkText}`;
    };

    const filteredUsers = users.filter((user) => {
        const matchesSearch =
            user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            user.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            user.phone?.includes(searchQuery);
        const matchesRole = roleFilter === "all" || user.role === roleFilter;
        return matchesSearch && matchesRole;
    });

    const filteredWebsiteAdmins = websiteAdmins.filter((admin) => {
        const matchesSearch =
            admin.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            admin.uid?.includes(searchQuery);
        if (roleFilter === "all") return matchesSearch;
        if (roleFilter === "none") return matchesSearch && admin.roles.length === 0;
        return matchesSearch && admin.roles.includes(roleFilter as AdminRole);
    });

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader className="w-8 h-8 text-brand-primary animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                        User Management
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400">
                        Manage admin roles and access permissions
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {isSuperAdmin && (
                        <button
                            onClick={() => setShowInviteModal(true)}
                            className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
                        >
                            <UserPlus className="w-4 h-4" />
                            Invite Admin
                        </button>
                    )}
                    <button
                        onClick={fetchData}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg"
                        title="Refresh"
                    >
                        <RefreshCw className="w-5 h-5 text-gray-500" />
                    </button>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-gray-200 dark:border-dark-border">
                <button
                    onClick={() => setActiveTab("websiteAdmins")}
                    className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${activeTab === "websiteAdmins"
                        ? "border-brand-primary text-brand-primary"
                        : "border-transparent text-gray-500 hover:text-gray-700"
                        }`}
                >
                    <Crown className="w-4 h-4 inline mr-2" />
                    Admin Roles
                </button>
                <button
                    onClick={() => setActiveTab("users")}
                    className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${activeTab === "users"
                        ? "border-brand-primary text-brand-primary"
                        : "border-transparent text-gray-500 hover:text-gray-700"
                        }`}
                >
                    <Users className="w-4 h-4 inline mr-2" />
                    App Users
                </button>
            </div>

            {/* Success Message */}
            {successMessage && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 flex items-center gap-3"
                >
                    <CheckCircle className="w-5 h-5 text-green-500" />
                    <p className="text-green-700 dark:text-green-400">{successMessage}</p>
                </motion.div>
            )}

            {/* Error Message */}
            {error && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-red-500" />
                    <p className="text-red-700 dark:text-red-400">{error}</p>
                    <button onClick={fetchData} className="ml-auto text-red-600 hover:text-red-700 font-medium">
                        Retry
                    </button>
                </div>
            )}

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by email or UID..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    />
                </div>
                {activeTab === "websiteAdmins" ? (
                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        className="px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white"
                    >
                        <option value="all">All</option>
                        <option value="superadmin">Super Admin</option>
                        <option value="orders_management">Orders</option>
                        <option value="leads_management">Leads</option>
                        <option value="site_admin">Site Admin</option>
                        <option value="inventory_management">Inventory</option>
                        <option value="none">No Roles</option>
                    </select>
                ) : (
                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        className="px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white"
                    >
                        <option value="all">All Roles</option>
                        <option value="admin">Admins</option>
                        <option value="staff">Staff</option>
                        <option value="customer">Customers</option>
                    </select>
                )}
            </div>

            {/* Content based on active tab */}
            {activeTab === "websiteAdmins" ? (
                <div className="space-y-4">
                    {/* Role Legend */}
                    <div className="bg-gradient-to-r from-purple-50 to-amber-50 dark:from-purple-900/20 dark:to-amber-900/20 rounded-xl p-5 border border-purple-200 dark:border-purple-800">
                        <div className="flex items-center gap-2 mb-4">
                            <Info className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                            <h3 className="font-semibold text-gray-900 dark:text-white">Access Levels</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {(["superadmin", ...ASSIGNABLE_ROLES] as AdminRole[]).map((role) => (
                                <div key={role} className="flex items-start gap-3 p-3 bg-white dark:bg-dark-bgSecondary rounded-lg">
                                    <div className={`w-3 h-3 rounded-full mt-1.5 ${ROLE_COLORS[role].bg} ${ROLE_COLORS[role].darkBg}`} />
                                    <div>
                                        <p className="font-medium text-gray-900 dark:text-white text-sm">{ROLE_LABELS[role]}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{ROLE_DESCRIPTIONS[role]}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Pending Invites */}
                    {isSuperAdmin && pendingInvites.length > 0 && (
                        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden">
                            <div className="bg-blue-50 dark:bg-blue-900/20 border-b border-blue-200 dark:border-blue-800 p-4">
                                <p className="text-blue-700 dark:text-blue-400 text-sm">
                                    <Mail className="w-4 h-4 inline mr-2" />
                                    <strong>Pending Invites</strong> — These users have been invited but haven't signed in yet.
                                </p>
                            </div>
                            <div className="divide-y divide-gray-200 dark:divide-dark-border">
                                {pendingInvites.map((invite) => (
                                    <div key={invite.id} className="p-4 sm:p-6 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-blue-100 dark:bg-blue-900/30">
                                                    <Mail className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <p className="font-medium text-gray-900 dark:text-white">
                                                            {invite.email}
                                                        </p>
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">
                                                            <Clock className="w-3 h-3" />
                                                            Pending
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                                        Invited: {new Date(invite.invitedAt).toLocaleDateString()}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <div className="flex flex-wrap gap-1.5">
                                                    {invite.roles.map((role) => (
                                                        <span
                                                            key={role}
                                                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${getRoleBadgeClasses(role)}`}
                                                        >
                                                            {ROLE_LABELS[role] ?? role}
                                                        </span>
                                                    ))}
                                                </div>
                                                <button
                                                    onClick={() => handleCancelInvite(invite.id)}
                                                    className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                                                    title="Revoke invite"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Admins List */}
                    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden">
                        <div className="bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800 p-4">
                            <p className="text-amber-700 dark:text-amber-400 text-sm">
                                <Crown className="w-4 h-4 inline mr-2" />
                                <strong>Admin Roles</strong> — Users can have multiple roles. Click "Edit Roles" to assign access levels.
                            </p>
                        </div>
                        <div className="divide-y divide-gray-200 dark:divide-dark-border">
                            {filteredWebsiteAdmins.length === 0 ? (
                                <div className="px-6 py-12 text-center">
                                    <Crown className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                                    <p className="text-gray-500 dark:text-gray-400">No admins found</p>
                                </div>
                            ) : (
                                filteredWebsiteAdmins.map((admin) => {
                                    const isDefaultSuperAdmin = admin.email === DEFAULT_SUPER_ADMIN_EMAIL;
                                    return (
                                        <div
                                            key={admin.uid}
                                            className={`p-4 sm:p-6 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors ${isDefaultSuperAdmin ? "bg-amber-50/50 dark:bg-amber-900/10" : ""}`}
                                        >
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isDefaultSuperAdmin ? "bg-amber-100 dark:bg-amber-900/30" : "bg-brand-primary/10"}`}>
                                                        <span className={`font-semibold ${isDefaultSuperAdmin ? "text-amber-600 dark:text-amber-400" : "text-brand-primary"}`}>
                                                            {admin.email?.charAt(0)?.toUpperCase() || "U"}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="font-medium text-gray-900 dark:text-white">
                                                                {admin.email}
                                                            </p>
                                                            {isDefaultSuperAdmin && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400">
                                                                    <Star className="w-3 h-3" />
                                                                    Built-in
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-sm text-gray-500 dark:text-gray-400">
                                                            Added: {isDefaultSuperAdmin ? "Built-in" : admin.createdAt ? new Date(admin.createdAt).toLocaleDateString() : "—"}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-3">
                                                    {/* Role & Region Badges */}
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {admin.roles.length === 0 && !isDefaultSuperAdmin ? (
                                                            <span className="text-sm text-gray-400 dark:text-gray-500 italic">
                                                                No roles assigned
                                                            </span>
                                                        ) : (
                                                            (isDefaultSuperAdmin ? ["superadmin" as AdminRole] : admin.roles).map((role) => (
                                                                <span
                                                                    key={role}
                                                                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${getRoleBadgeClasses(role)}`}
                                                                >
                                                                    {ROLE_LABELS[role] ?? role}
                                                                </span>
                                                            ))
                                                        )}
                                                        {admin.regionAccess === 'india' && (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400">
                                                                <MapPin className="w-3 h-3" />
                                                                India
                                                            </span>
                                                        )}
                                                        {admin.regionAccess === 'all' && (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400">
                                                                <Globe className="w-3 h-3" />
                                                                All Regions
                                                            </span>
                                                        )}
                                                    </div>

                                                    {/* Edit & Delete Buttons */}
                                                    {!isDefaultSuperAdmin && (
                                                        <div className="flex items-center gap-1">
                                                            <button
                                                                onClick={() => openRoleEditor(admin)}
                                                                className="px-3 py-1.5 text-sm font-medium text-brand-primary hover:bg-brand-primary/10 rounded-lg transition-colors whitespace-nowrap"
                                                            >
                                                                Edit Roles
                                                            </button>
                                                            {isSuperAdmin && (
                                                                <button
                                                                    onClick={() => setShowDeleteConfirm(admin)}
                                                                    className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                                                                    title="Delete admin"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                    {isDefaultSuperAdmin && (
                                                        <span className="text-sm text-gray-400 dark:text-gray-500 italic whitespace-nowrap">
                                                            Cannot modify
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                /* App Users Table */
                <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden overflow-x-auto">
                    <table className="w-full min-w-[600px]">
                        <thead className="bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border">
                            <tr>
                                <th className="text-left px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">User</th>
                                <th className="text-left px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Contact</th>
                                <th className="text-left px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Role</th>
                                {isSuperAdmin && (
                                    <th className="text-right px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                            {filteredUsers.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-6 py-12 text-center">
                                        <Users className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                                        <p className="text-gray-500 dark:text-gray-400">
                                            {searchQuery || roleFilter !== "all" ? "No users match your filters" : "No users found"}
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                filteredUsers.map((u) => (
                                    <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-brand-primary/10 rounded-full flex items-center justify-center">
                                                    <span className="text-brand-primary font-semibold">
                                                        {u.name?.charAt(0)?.toUpperCase() || "U"}
                                                    </span>
                                                </div>
                                                <div>
                                                    <p className="font-medium text-gray-900 dark:text-white">{u.name || "Unnamed User"}</p>
                                                    <p className="text-sm text-gray-500 dark:text-gray-400">ID: {u.id.slice(0, 8)}...</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="text-gray-900 dark:text-white text-sm">{u.email || "—"}</p>
                                            <p className="text-gray-500 dark:text-gray-400 text-sm">{u.phone || "—"}</p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium capitalize ${
                                                u.role === "admin" ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
                                                : u.role === "staff" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                                                : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400"
                                            }`}>
                                                {u.role === "admin" ? <ShieldCheck className="w-3.5 h-3.5" /> : u.role === "staff" ? <Shield className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                                                {u.role}
                                            </span>
                                        </td>
                                        {isSuperAdmin && (
                                            <td className="px-6 py-4 text-right">
                                                <select
                                                    value={u.role}
                                                    onChange={(e) => handleAppRoleChange(u.id, e.target.value)}
                                                    disabled={updatingRole}
                                                    className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg"
                                                >
                                                    <option value="customer">Customer</option>
                                                    <option value="staff">Staff</option>
                                                    <option value="admin">Admin</option>
                                                </select>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Role Edit Modal */}
            <AnimatePresence>
                {showRoleModal && selectedAdmin && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl p-6 w-full max-w-lg mx-4"
                        >
                            <div className="flex items-center justify-between mb-6">
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                                        Edit Roles
                                    </h2>
                                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                        {selectedAdmin.email}
                                    </p>
                                </div>
                                <button
                                    onClick={() => { setShowRoleModal(false); setSelectedAdmin(null); }}
                                    className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Role Checkboxes */}
                            <div className="space-y-3 mb-6">
                                {/* Superadmin - special handling */}
                                <label
                                    className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                                        pendingRoles.includes("superadmin")
                                            ? "border-purple-500 bg-purple-50 dark:bg-purple-900/20 dark:border-purple-400"
                                            : "border-gray-200 dark:border-dark-border hover:border-purple-300"
                                    }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={pendingRoles.includes("superadmin")}
                                        onChange={() => toggleRole("superadmin")}
                                        className="mt-0.5 w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                                    />
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2">
                                            <Crown className="w-4 h-4 text-amber-500" />
                                            <p className="font-medium text-gray-900 dark:text-white">{ROLE_LABELS.superadmin}</p>
                                        </div>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{ROLE_DESCRIPTIONS.superadmin}</p>
                                    </div>
                                </label>

                                <div className="border-t border-gray-200 dark:border-dark-border my-2" />

                                {ASSIGNABLE_ROLES.map((role) => (
                                    <label
                                        key={role}
                                        className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                                            pendingRoles.includes("superadmin")
                                                ? "opacity-50 pointer-events-none border-gray-100 dark:border-dark-border"
                                                : pendingRoles.includes(role)
                                                    ? `border-brand-primary bg-brand-primary/5 dark:border-brand-primary`
                                                    : "border-gray-200 dark:border-dark-border hover:border-brand-primary/50"
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={pendingRoles.includes(role) || pendingRoles.includes("superadmin")}
                                            onChange={() => toggleRole(role)}
                                            disabled={pendingRoles.includes("superadmin")}
                                            className="mt-0.5 w-4 h-4 text-brand-primary border-gray-300 rounded focus:ring-brand-primary"
                                        />
                                        <div className="flex-1">
                                            <p className="font-medium text-gray-900 dark:text-white">{ROLE_LABELS[role]}</p>
                                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{ROLE_DESCRIPTIONS[role]}</p>
                                        </div>
                                    </label>
                                ))}

                                {pendingRoles.includes("superadmin") && (
                                    <p className="text-sm text-purple-600 dark:text-purple-400 italic px-1">
                                        Super Admin has all permissions — individual roles are not needed.
                                    </p>
                                )}
                                {pendingRoles.includes("india_ops") && (
                                    <p className="text-sm text-orange-600 dark:text-orange-400 px-1 flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                                        India Operations role requires India region access.
                                    </p>
                                )}
                            </div>

                            {/* Region Access */}
                            {isSuperAdmin && (
                                <div className="mb-6">
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Region Access
                                    </label>
                                    <select
                                        value={pendingRegionAccess || 'global'}
                                        onChange={(e) => setPendingRegionAccess(e.target.value as RegionAccess)}
                                        className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                                    >
                                        <option value="global">Global (default)</option>
                                        <option value="india">India only</option>
                                        <option value="all">All Regions (superadmin)</option>
                                    </select>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
                                        {pendingRegionAccess === 'india'
                                            ? 'This admin will only see India collections and data.'
                                            : pendingRegionAccess === 'all'
                                            ? 'This admin can switch between Global, India, and All views.'
                                            : 'This admin will see global collections (US/default).'}
                                    </p>
                                </div>
                            )}

                            {/* Actions */}
                            <div className="flex gap-3">
                                <button
                                    onClick={() => { setShowRoleModal(false); setSelectedAdmin(null); }}
                                    className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bg"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={saveRoles}
                                    disabled={updatingRole}
                                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark disabled:opacity-50"
                                >
                                    {updatingRole ? (
                                        <><Loader className="w-4 h-4 animate-spin" /> Saving...</>
                                    ) : (
                                        <><CheckCircle className="w-4 h-4" /> Save Roles</>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Confirmation Modal */}
            <AnimatePresence>
                {showConfirmModal && confirmAction && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl p-6 w-full max-w-md mx-4"
                        >
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center">
                                    <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                                        Confirm Role Change
                                    </h2>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                        {confirmAction.admin.email}
                                    </p>
                                </div>
                            </div>

                            <div className="bg-gray-50 dark:bg-dark-bg rounded-lg p-4 mb-4">
                                {confirmAction.newRoles.length === 0 ? (
                                    <p className="text-red-600 dark:text-red-400 font-medium">
                                        All roles will be removed. This user will lose admin access.
                                    </p>
                                ) : (
                                    <div>
                                        <p className="text-gray-600 dark:text-gray-400 mb-2">New roles:</p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {confirmAction.newRoles.map((role) => (
                                                <span key={role} className={`px-2.5 py-1 rounded-full text-xs font-medium ${getRoleBadgeClasses(role)}`}>
                                                    {ROLE_LABELS[role] ?? role}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {confirmAction.newRoles.includes("superadmin") && !confirmAction.admin.roles.includes("superadmin") && (
                                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3 mb-4">
                                    <p className="text-amber-700 dark:text-amber-400 text-sm">
                                        <AlertTriangle className="w-4 h-4 inline mr-1" />
                                        Super Admin can manage all users and roles.
                                    </p>
                                </div>
                            )}

                            <div className="flex gap-3">
                                <button
                                    onClick={() => { setShowConfirmModal(false); setConfirmAction(null); }}
                                    disabled={updatingRole}
                                    className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bg disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => executeRoleChange(confirmAction.admin, confirmAction.newRoles)}
                                    disabled={updatingRole}
                                    className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg disabled:opacity-50 ${
                                        confirmAction.newRoles.length === 0
                                            ? "bg-red-600 hover:bg-red-700 text-white"
                                            : "bg-brand-primary hover:bg-brand-primaryDark text-white"
                                    }`}
                                >
                                    {updatingRole ? (
                                        <><Loader className="w-4 h-4 animate-spin" /> Updating...</>
                                    ) : (
                                        <><CheckCircle className="w-4 h-4" /> Confirm</>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Delete Admin Confirmation Modal */}
            <AnimatePresence>
                {showDeleteConfirm && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl p-6 w-full max-w-md mx-4"
                        >
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                                    <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                                        Delete Admin
                                    </h2>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                        {showDeleteConfirm.email}
                                    </p>
                                </div>
                            </div>

                            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-4">
                                <p className="text-red-700 dark:text-red-400 text-sm">
                                    This will permanently delete this admin's account, including their Firebase Auth account and all admin roles. This action cannot be undone.
                                </p>
                            </div>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowDeleteConfirm(null)}
                                    disabled={deletingAdmin}
                                    className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bg disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => handleDeleteAdmin(showDeleteConfirm)}
                                    disabled={deletingAdmin}
                                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg disabled:opacity-50"
                                >
                                    {deletingAdmin ? (
                                        <><Loader className="w-4 h-4 animate-spin" /> Deleting...</>
                                    ) : (
                                        <><Trash2 className="w-4 h-4" /> Delete</>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Invite Admin Modal */}
            <AnimatePresence>
                {showInviteModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl p-6 w-full max-w-lg mx-4"
                        >
                            <div className="flex items-center justify-between mb-6">
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                                        Invite Admin
                                    </h2>
                                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                        Send an invitation to grant admin access
                                    </p>
                                </div>
                                <button
                                    onClick={() => { setShowInviteModal(false); setInviteEmail(""); setInviteRoles([]); setInviteMessage(""); }}
                                    className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Email Input */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Email Address
                                </label>
                                <input
                                    type="email"
                                    value={inviteEmail}
                                    onChange={(e) => setInviteEmail(e.target.value)}
                                    placeholder="admin@example.com"
                                    className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                                />
                            </div>

                            {/* Role Selection */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    Assign Roles
                                </label>
                                <div className="space-y-2">
                                    {(["superadmin", ...ASSIGNABLE_ROLES] as AdminRole[]).map((role) => (
                                        <label
                                            key={role}
                                            className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                                                inviteRoles.includes("superadmin") && role !== "superadmin"
                                                    ? "opacity-50 pointer-events-none border-gray-100 dark:border-dark-border"
                                                    : inviteRoles.includes(role)
                                                        ? role === "superadmin"
                                                            ? "border-purple-500 bg-purple-50 dark:bg-purple-900/20 dark:border-purple-400"
                                                            : "border-brand-primary bg-brand-primary/5 dark:border-brand-primary"
                                                        : "border-gray-200 dark:border-dark-border hover:border-brand-primary/50"
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={inviteRoles.includes(role) || (role !== "superadmin" && inviteRoles.includes("superadmin"))}
                                                onChange={() => toggleInviteRole(role)}
                                                disabled={role !== "superadmin" && inviteRoles.includes("superadmin")}
                                                className="mt-0.5 w-4 h-4 text-brand-primary border-gray-300 rounded focus:ring-brand-primary"
                                            />
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                    {role === "superadmin" && <Crown className="w-4 h-4 text-amber-500" />}
                                                    <p className="font-medium text-gray-900 dark:text-white text-sm">{ROLE_LABELS[role]}</p>
                                                </div>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{ROLE_DESCRIPTIONS[role]}</p>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                                {inviteRoles.includes("india_ops") && (
                                    <p className="text-sm text-orange-600 dark:text-orange-400 mt-2 px-1 flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                                        India Operations role will auto-set region access to India.
                                    </p>
                                )}
                            </div>

                            {/* Optional Message */}
                            <div className="mb-6">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Message (optional)
                                </label>
                                <textarea
                                    value={inviteMessage}
                                    onChange={(e) => setInviteMessage(e.target.value)}
                                    placeholder="Add a personal message to the invitation..."
                                    rows={3}
                                    className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
                                />
                            </div>

                            {/* Actions */}
                            <div className="flex gap-3">
                                <button
                                    onClick={() => { setShowInviteModal(false); setInviteEmail(""); setInviteRoles([]); setInviteMessage(""); }}
                                    className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bg"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSendInvite}
                                    disabled={sendingInvite || !inviteEmail.trim() || inviteRoles.length === 0}
                                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark disabled:opacity-50"
                                >
                                    {sendingInvite ? (
                                        <><Loader className="w-4 h-4 animate-spin" /> Sending...</>
                                    ) : (
                                        <><Mail className="w-4 h-4" /> Send Invite</>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
