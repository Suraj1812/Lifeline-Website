import { doc, getDoc, setDoc, deleteDoc, collection, getDocs, updateDoc, addDoc, query, where } from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";
import { AdminRole } from "@/types/roles";
import { migrateOldRole } from "@/utils/permissions";

// Separate collection for Lifeline website admins
const COLLECTION_NAME = "lifeline_website_admins";

export interface WebsiteAdmin {
    uid: string;
    email: string;
    roles: AdminRole[];
    regionAccess?: 'india' | 'global' | 'all';
    createdAt: string;
    createdBy?: string;
    updatedAt?: string;
    updatedBy?: string;
}

/**
 * Get a user's website admin document.
 * Handles backward compatibility with old 'role' string field.
 */
export async function getWebsiteAdminRole(uid: string): Promise<WebsiteAdmin | null> {
    if (!isFirebaseConfigured || !db) return null;

    try {
        const docRef = doc(db, COLLECTION_NAME, uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const data = docSnap.data();

            // Handle backward compatibility: old 'role' string → new 'roles' array
            let roles: AdminRole[] = [];
            if (data.roles && Array.isArray(data.roles)) {
                roles = data.roles as AdminRole[];
            } else if (data.role && typeof data.role === "string") {
                roles = migrateOldRole(data.role);
            }

            return {
                uid,
                email: data.email || "",
                roles,
                regionAccess: data.regionAccess || undefined,
                createdAt: data.createdAt || "",
                createdBy: data.createdBy,
                updatedAt: data.updatedAt,
                updatedBy: data.updatedBy,
            };
        }
        return null;
    } catch (error) {
        console.error("Error checking website admin role:", error);
        return null;
    }
}

/**
 * Create or get a user's document in the admin collection.
 * Called on every login - creates the doc if it doesn't exist.
 * User won't have any roles until a superadmin assigns them.
 */
export async function ensureWebsiteAdminDoc(uid: string, email: string): Promise<WebsiteAdmin | null> {
    if (!isFirebaseConfigured || !db) return null;

    try {
        const docRef = doc(db, COLLECTION_NAME, uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const data = docSnap.data();
            let roles: AdminRole[] = [];
            if (data.roles && Array.isArray(data.roles)) {
                roles = data.roles as AdminRole[];
            } else if (data.role && typeof data.role === "string") {
                roles = migrateOldRole(data.role);
            }
            return {
                uid,
                email: data.email || email,
                roles,
                regionAccess: data.regionAccess || undefined,
                createdAt: data.createdAt || "",
                createdBy: data.createdBy,
                updatedAt: data.updatedAt,
                updatedBy: data.updatedBy,
            };
        }

        // Create new document (without roles - they're not an admin yet)
        const newAdminDoc = {
            email,
            roles: [] as AdminRole[],
            createdAt: new Date().toISOString(),
        };

        await setDoc(docRef, newAdminDoc);
        return { uid, ...newAdminDoc };
    } catch (error) {
        console.error("Error ensuring website admin doc:", error);
        return null;
    }
}

/**
 * Set all roles for a website admin (replaces existing roles).
 * Only superadmin should call this.
 */
export async function setWebsiteAdminRoles(
    uid: string,
    roles: AdminRole[],
    updatedBy: string,
    email?: string
): Promise<boolean> {
    if (!isFirebaseConfigured || !db) return false;

    try {
        const docRef = doc(db, COLLECTION_NAME, uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            await updateDoc(docRef, {
                roles,
                updatedAt: new Date().toISOString(),
                updatedBy,
            });
        } else {
            await setDoc(docRef, {
                email: email || "",
                roles,
                createdAt: new Date().toISOString(),
                createdBy: updatedBy,
                updatedAt: new Date().toISOString(),
                updatedBy,
            });
        }

        return true;
    } catch (error) {
        console.error("Error setting website admin roles:", error);
        return false;
    }
}

/**
 * Add a single role to a user's admin roles.
 */
export async function addRoleToAdmin(
    uid: string,
    role: AdminRole,
    updatedBy: string
): Promise<boolean> {
    if (!isFirebaseConfigured || !db) return false;

    try {
        const current = await getWebsiteAdminRole(uid);
        if (!current) return false;

        const updatedRoles = current.roles.includes(role)
            ? current.roles
            : [...current.roles, role];

        return await setWebsiteAdminRoles(uid, updatedRoles, updatedBy);
    } catch (error) {
        console.error("Error adding role to admin:", error);
        return false;
    }
}

/**
 * Remove a single role from a user's admin roles.
 */
export async function removeRoleFromAdmin(
    uid: string,
    role: AdminRole,
    updatedBy: string
): Promise<boolean> {
    if (!isFirebaseConfigured || !db) return false;

    try {
        const current = await getWebsiteAdminRole(uid);
        if (!current) return false;

        const updatedRoles = current.roles.filter((r) => r !== role);
        return await setWebsiteAdminRoles(uid, updatedRoles, updatedBy);
    } catch (error) {
        console.error("Error removing role from admin:", error);
        return false;
    }
}

/**
 * Remove all roles from a user (demote to regular user).
 * Keeps the document intact.
 */
export async function removeWebsiteAdminRole(uid: string, updatedBy: string): Promise<boolean> {
    if (!isFirebaseConfigured || !db) return false;

    try {
        const docRef = doc(db, COLLECTION_NAME, uid);
        const docSnap = await getDoc(docRef);

        if (!docSnap.exists()) return false;

        await updateDoc(docRef, {
            roles: [],
            updatedAt: new Date().toISOString(),
            updatedBy,
        });

        return true;
    } catch (error) {
        console.error("Error removing website admin role:", error);
        return false;
    }
}

/**
 * Delete a user's document entirely.
 */
export async function deleteWebsiteAdminDoc(uid: string): Promise<boolean> {
    if (!isFirebaseConfigured || !db) return false;

    try {
        const docRef = doc(db, COLLECTION_NAME, uid);
        await deleteDoc(docRef);
        return true;
    } catch (error) {
        console.error("Error deleting website admin doc:", error);
        return false;
    }
}

/**
 * Get all users in the website admin collection.
 */
export async function getAllWebsiteAdmins(): Promise<WebsiteAdmin[]> {
    if (!isFirebaseConfigured || !db) return [];

    try {
        const collectionRef = collection(db, COLLECTION_NAME);
        const snapshot = await getDocs(collectionRef);
        return snapshot.docs.map((docSnap) => {
            const data = docSnap.data();
            let roles: AdminRole[] = [];
            if (data.roles && Array.isArray(data.roles)) {
                roles = data.roles as AdminRole[];
            } else if (data.role && typeof data.role === "string") {
                roles = migrateOldRole(data.role);
            }
            return {
                uid: docSnap.id,
                email: data.email || "",
                roles,
                regionAccess: data.regionAccess || undefined,
                createdAt: data.createdAt || "",
                createdBy: data.createdBy,
                updatedAt: data.updatedAt,
                updatedBy: data.updatedBy,
            };
        });
    } catch (error) {
        console.error("Error getting website admins:", error);
        return [];
    }
}

// ===== Admin Invites =====

const INVITES_COLLECTION = "pending_admin_invites";

export interface AdminInvite {
    id: string;
    email: string;
    roles: AdminRole[];
    regionAccess?: 'india' | 'global' | 'all';
    invitedBy: string;
    invitedAt: string;
    status: "pending" | "accepted";
    message?: string;
    acceptedAt?: string;
    acceptedByUid?: string;
}

/**
 * Create a pending admin invite.
 */
export async function createAdminInvite(
    email: string,
    roles: AdminRole[],
    invitedBy: string,
    message?: string,
    regionAccess?: 'india' | 'global' | 'all'
): Promise<AdminInvite | null> {
    if (!isFirebaseConfigured || !db) return null;

    try {
        const inviteData = {
            email: email.toLowerCase().trim(),
            roles,
            invitedBy,
            invitedAt: new Date().toISOString(),
            status: "pending" as const,
            ...(message ? { message } : {}),
            ...(regionAccess ? { regionAccess } : {}),
        };

        const collectionRef = collection(db, INVITES_COLLECTION);
        const docRef = await addDoc(collectionRef, inviteData);
        return { id: docRef.id, ...inviteData };
    } catch (error) {
        console.error("Error creating admin invite:", error);
        return null;
    }
}

/**
 * Get a pending invite by email address.
 */
export async function getPendingInviteByEmail(email: string): Promise<AdminInvite | null> {
    if (!isFirebaseConfigured || !db) return null;

    try {
        const collectionRef = collection(db, INVITES_COLLECTION);
        const q = query(
            collectionRef,
            where("email", "==", email.toLowerCase().trim()),
            where("status", "==", "pending")
        );
        const snapshot = await getDocs(q);

        if (snapshot.empty) return null;

        const docSnap = snapshot.docs[0];
        const data = docSnap.data();
        return {
            id: docSnap.id,
            email: data.email,
            roles: data.roles || [],
            regionAccess: data.regionAccess || undefined,
            invitedBy: data.invitedBy,
            invitedAt: data.invitedAt,
            status: data.status,
            message: data.message,
        };
    } catch (error) {
        console.error("Error getting pending invite:", error);
        return null;
    }
}

/**
 * Accept an invite: create admin doc with assigned roles, mark invite as accepted.
 */
export async function acceptInvite(inviteId: string, uid: string, email: string): Promise<boolean> {
    if (!isFirebaseConfigured || !db) return false;

    try {
        // Get invite data
        const inviteRef = doc(db, INVITES_COLLECTION, inviteId);
        const inviteSnap = await getDoc(inviteRef);
        if (!inviteSnap.exists()) return false;

        const inviteData = inviteSnap.data();
        if (inviteData.status !== "pending") return false;

        // Create admin doc with invited roles and regionAccess
        const adminDocRef = doc(db, COLLECTION_NAME, uid);
        await setDoc(adminDocRef, {
            email,
            roles: inviteData.roles || [],
            ...(inviteData.regionAccess ? { regionAccess: inviteData.regionAccess } : {}),
            createdAt: new Date().toISOString(),
            createdBy: inviteData.invitedBy,
        });

        // Mark invite as accepted
        await updateDoc(inviteRef, {
            status: "accepted",
            acceptedAt: new Date().toISOString(),
            acceptedByUid: uid,
        });

        return true;
    } catch (error) {
        console.error("Error accepting invite:", error);
        return false;
    }
}

/**
 * Get all invites (for listing in admin UI).
 */
export async function getAllInvites(): Promise<AdminInvite[]> {
    if (!isFirebaseConfigured || !db) return [];

    try {
        const collectionRef = collection(db, INVITES_COLLECTION);
        const snapshot = await getDocs(collectionRef);
        return snapshot.docs.map((docSnap) => {
            const data = docSnap.data();
            return {
                id: docSnap.id,
                email: data.email,
                roles: data.roles || [],
                regionAccess: data.regionAccess || undefined,
                invitedBy: data.invitedBy,
                invitedAt: data.invitedAt,
                status: data.status,
                message: data.message,
                acceptedAt: data.acceptedAt,
                acceptedByUid: data.acceptedByUid,
            };
        });
    } catch (error) {
        console.error("Error getting invites:", error);
        return [];
    }
}

/**
 * Cancel/revoke a pending invite.
 */
export async function cancelInvite(inviteId: string): Promise<boolean> {
    if (!isFirebaseConfigured || !db) return false;

    try {
        const inviteRef = doc(db, INVITES_COLLECTION, inviteId);
        await deleteDoc(inviteRef);
        return true;
    } catch (error) {
        console.error("Error canceling invite:", error);
        return false;
    }
}

/**
 * Check if an email belongs to an active admin or has a pending invite.
 */
export async function isAdminEmail(email: string): Promise<boolean> {
    if (!isFirebaseConfigured || !db) return false;

    try {
        const normalizedEmail = email.toLowerCase().trim();

        // Check active admins
        const adminsRef = collection(db, COLLECTION_NAME);
        const q = query(adminsRef, where("email", "==", normalizedEmail));
        const snap = await getDocs(q);
        if (!snap.empty) return true;

        // Check pending invites
        const invite = await getPendingInviteByEmail(normalizedEmail);
        return invite !== null;
    } catch (error) {
        console.error("Error checking admin email:", error);
        return false;
    }
}
