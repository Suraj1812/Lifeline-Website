import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, ReactNode } from "react";
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  sendEmailVerification,
  reload,
  reauthenticateWithCredential,
  updatePassword as fbUpdatePassword,
  EmailAuthProvider,
} from "firebase/auth";
import { auth, isFirebaseConfigured } from "../services/firebase";
import { User, usersApi, apiRequest } from "../services/api";
import { firestoreUsersApi } from "../services/firestoreUsers";
import { getWebsiteAdminRole, WebsiteAdmin, getPendingInviteByEmail, acceptInvite } from "../services/firestoreWebsiteAdmins";
import { AdminRole, Permission, RegionAccess } from "@/types/roles";
import {
  getPermissionsForRoles,
  hasPermission as hasPermissionUtil,
  hasAnyPermission as hasAnyPermissionUtil,
  hasAllPermissions as hasAllPermissionsUtil,
  hasAnyAdminRole as hasAnyAdminRoleUtil,
  getHighestRoleLabel,
} from "@/utils/permissions";
import { bufferEvent } from "@/services/journeyEventBuffer";
import { getOrCreateVisitorId, setIdentity } from "@/services/journeySession";
import { claimSignInOnce, forgetSignIn } from "@/services/journeyLink";
import {
  trackSignUp,
  trackLogin,
  trackPasswordResetStarted,
  trackEmailVerificationSent,
  trackLogout,
} from "@/services/analytics/engagement";

// Default super admin email - this user always has super admin access
const DEFAULT_SUPER_ADMIN_EMAIL: string = import.meta.env.VITE_OWNER_EMAIL || "not-set";

interface AuthContextType {
  user: FirebaseUser | null;
  userProfile: User | null;
  websiteAdminRole: WebsiteAdmin | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateUserProfile: (data: Partial<User>) => Promise<void>;
  emailVerified: boolean;
  hasPasswordProvider: boolean;
  sendVerificationEmail: () => Promise<void>;
  refreshUser: () => Promise<void>;
  // RBAC fields
  adminRoles: AdminRole[];
  userPermissions: Permission[];
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
  hasAllPermissions: (permissions: Permission[]) => boolean;
  hasAnyAdminRole: boolean;
  roleLabel: string;
  // Region access
  regionAccess: RegionAccess | undefined;
  // Legacy (derived from new system)
  isStaff: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userRefreshCounter, setUserRefreshCounter] = useState(0);
  const [userProfile, setUserProfile] = useState<User | null>(null);
  const [websiteAdminRole, setWebsiteAdminRole] = useState<WebsiteAdmin | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Listen to auth state changes
  useEffect(() => {
    // If Firebase is not configured, just set loading to false
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);

      if (firebaseUser) {
        try {
          // Fetch or create user profile using Firestore directly
          const profile = await firestoreUsersApi.createOrUpdate(firebaseUser.uid, {
            // Phone sign-ins have no email: never write an empty one over the email the
            // App saved (a new profile still gets '' from createOrUpdate).
            email: firebaseUser.email || undefined,
            name: firebaseUser.displayName || undefined,
            phone: firebaseUser.phoneNumber || undefined,
          });
          setUserProfile(profile);

          // Journey tracking: link identity; once per sign-in (not on every restored page load)
          // log the login and link this visitor to the account on the server (strong link).
          try {
            setIdentity({ userId: firebaseUser.uid, email: firebaseUser.email || undefined });
            const visitorId = getOrCreateVisitorId();
            // Blog pages drop journey events, so the once-per-sign-in claim waits for a site page
            const onBlog = typeof window !== 'undefined' && window.location.pathname.startsWith('/blog');
            if (!onBlog && claimSignInOnce(firebaseUser.uid, visitorId)) {
              bufferEvent('user_logged_in', { metadata: { userId: firebaseUser.uid } });
              apiRequest('/journey/link', { method: 'POST', body: { visitorId }, requireAuth: true }).catch(() => {});
            }
          } catch {
            // Non-critical — don't block auth flow
          }

          // Link any guest orders to this user (fire-and-forget)
          usersApi.linkGuestOrders(firebaseUser.uid).catch(() => {});

          // Check if user has admin role in Firestore (only for admins added via dashboard)
          let adminDoc = await getWebsiteAdminRole(firebaseUser.uid);

          // If no admin roles, check for pending invite
          if ((!adminDoc || adminDoc.roles.length === 0) && firebaseUser.email) {
            try {
              const pendingInvite = await getPendingInviteByEmail(firebaseUser.email);
              if (pendingInvite) {
                const accepted = await acceptInvite(pendingInvite.id, firebaseUser.uid, firebaseUser.email);
                if (accepted) {
                  // Re-fetch admin doc with newly assigned roles
                  adminDoc = await getWebsiteAdminRole(firebaseUser.uid);
                }
              }
            } catch (inviteErr) {
              console.error("Error checking pending invite:", inviteErr);
            }
          }

          setWebsiteAdminRole(adminDoc);
        } catch (err) {
          console.error("Error fetching user profile:", err);
          setUserProfile(null);
          setWebsiteAdminRole(null);
        }
      } else {
        setUserProfile(null);
        setWebsiteAdminRole(null);
        forgetSignIn();
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!auth) {
      setError("Authentication not configured");
      throw new Error("Authentication not configured");
    }
    try {
      setError(null);
      setLoading(true);
      await signInWithEmailAndPassword(auth, email, password);
      // GA4: successful email login. PHI-safe — `method` enum only, no email forwarded.
      try { trackLogin('email'); } catch { /* analytics non-critical */ }
    } catch (err: any) {
      setError(getErrorMessage(err.code));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email: string, password: string, name: string) => {
    if (!auth) {
      setError("Authentication not configured");
      throw new Error("Authentication not configured");
    }
    try {
      setError(null);
      setLoading(true);
      const { user: newUser } = await createUserWithEmailAndPassword(auth, email, password);

      // Update display name
      await updateProfile(newUser, { displayName: name });

      // Send email verification
      await sendEmailVerification(newUser);
      // GA4: verification email triggered as part of signup flow. PHI-safe.
      try { trackEmailVerificationSent('signup'); } catch { /* analytics non-critical */ }

      // Create user profile in Firestore
      await firestoreUsersApi.createOrUpdate(newUser.uid, { email, name });

      // Journey tracking: log signup event
      try {
        bufferEvent('user_signed_up', { metadata: { userId: newUser.uid } });
      } catch { /* non-critical */ }

      // GA4: sign_up event. PHI-safe — only the `method` enum is forwarded.
      try { trackSignUp('email'); } catch { /* analytics non-critical */ }
    } catch (err: any) {
      setError(getErrorMessage(err.code));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    if (!auth) {
      setError("Authentication not configured");
      throw new Error("Authentication not configured");
    }
    try {
      setError(null);
      setLoading(true);
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const googleUser = result.user;

      // Create or update user profile
      await firestoreUsersApi.createOrUpdate(googleUser.uid, {
        email: googleUser.email || "",
        name: googleUser.displayName || undefined,
      });

      // GA4: distinguish new-account vs returning login via Firebase's
      // metadata timestamps. PHI-safe — only the `method` enum is forwarded.
      try {
        const meta = googleUser.metadata;
        const isNewUser =
          !!meta?.creationTime &&
          !!meta?.lastSignInTime &&
          meta.creationTime === meta.lastSignInTime;
        if (isNewUser) {
          trackSignUp('google');
        } else {
          trackLogin('google');
        }
      } catch { /* analytics non-critical */ }
    } catch (err: any) {
      setError(getErrorMessage(err.code));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    if (!auth) return;
    try {
      setError(null);
      await firebaseSignOut(auth);
      setUserProfile(null);
      setWebsiteAdminRole(null);
      // GA4: logout event. PHI-safe — no identifiers in event params.
      try { trackLogout('other'); } catch { /* analytics non-critical */ }
    } catch (err: any) {
      setError(getErrorMessage(err.code));
      throw err;
    }
  };

  const resetPassword = async (email: string) => {
    if (!auth) {
      setError("Authentication not configured");
      throw new Error("Authentication not configured");
    }
    try {
      setError(null);
      await sendPasswordResetEmail(auth, email);
      // GA4: password reset requested. PHI-safe — no email forwarded.
      try { trackPasswordResetStarted(); } catch { /* analytics non-critical */ }
    } catch (err: any) {
      setError(getErrorMessage(err.code));
      throw err;
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!user || !user.email) throw new Error("No user signed in");
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await fbUpdatePassword(user, newPassword);
  };

  const updateUserProfile = async (data: Partial<User>) => {
    if (!user || !userProfile) return;

    try {
      setError(null);
      const updatedProfile = await firestoreUsersApi.update(user.uid, data);
      setUserProfile(updatedProfile);

      // Update Firebase display name if name changed
      if (data.name && data.name !== user.displayName) {
        await updateProfile(user, { displayName: data.name });
      }
    } catch (err: any) {
      setError(err.message || "Failed to update profile");
      throw err;
    }
  };

  const hasPasswordProvider = useMemo(() => {
    return user?.providerData.some(p => p.providerId === 'password') ?? false;
  }, [user]);

  // Email verification status
  const emailVerified = useMemo(() => {
    if (!user) return false;
    const hasEmailProvider = user.providerData.some(p => p.providerId === 'password');
    if (!hasEmailProvider) return true; // phone-auth users are always verified
    const hasGoogleProvider = user.providerData.some(p => p.providerId === 'google.com');
    if (hasGoogleProvider) return true; // Google users are always verified
    return user.emailVerified;
  }, [user, user?.emailVerified, userRefreshCounter]);

  const sendVerificationEmail = async () => {
    if (!user) throw new Error("No user signed in");
    await sendEmailVerification(user);
    // GA4: resend of verification email. PHI-safe.
    try { trackEmailVerificationSent('resend'); } catch { /* analytics non-critical */ }
  };

  const refreshUser = async () => {
    if (!user || !auth) return;
    await reload(user);
    // Increment counter to trigger emailVerified recomputation
    setUserRefreshCounter(c => c + 1);
  };

  // Compute admin roles from websiteAdminRole document
  const adminRoles: AdminRole[] = useMemo(() => {
    // Default super admin always gets superadmin role
    if (user?.email === DEFAULT_SUPER_ADMIN_EMAIL) return ["superadmin"];
    return websiteAdminRole?.roles || [];
  }, [user?.email, websiteAdminRole]);

  // Derive all permissions from roles
  const userPermissions: Permission[] = useMemo(
    () => getPermissionsForRoles(adminRoles),
    [adminRoles]
  );

  // Permission checking functions
  const hasPermission = useCallback(
    (permission: Permission) => hasPermissionUtil(adminRoles, permission),
    [adminRoles]
  );

  const hasAnyPermission = useCallback(
    (permissions: Permission[]) => hasAnyPermissionUtil(adminRoles, permissions),
    [adminRoles]
  );

  const hasAllPermissions = useCallback(
    (permissions: Permission[]) => hasAllPermissionsUtil(adminRoles, permissions),
    [adminRoles]
  );

  const hasAnyAdminRole = useMemo(
    () => hasAnyAdminRoleUtil(adminRoles),
    [adminRoles]
  );

  const roleLabel = useMemo(
    () => getHighestRoleLabel(adminRoles),
    [adminRoles]
  );

  // Derive regionAccess from admin doc or superadmin status
  const regionAccess: RegionAccess | undefined = useMemo(() => {
    if (user?.email === DEFAULT_SUPER_ADMIN_EMAIL) return 'all';
    return websiteAdminRole?.regionAccess;
  }, [user?.email, websiteAdminRole]);

  // Legacy role flags (backward compatible, derived from new system)
  const isSuperAdmin = adminRoles.includes("superadmin");
  const isAdmin = hasAnyAdminRole;
  const isStaff = isAdmin || userProfile?.role === "staff";

  const value: AuthContextType = {
    user,
    userProfile,
    websiteAdminRole,
    loading,
    error,
    signIn,
    signUp,
    signOut,
    signInWithGoogle,
    resetPassword,
    changePassword,
    updateUserProfile,
    emailVerified,
    hasPasswordProvider,
    sendVerificationEmail,
    refreshUser,
    // RBAC
    adminRoles,
    userPermissions,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    hasAnyAdminRole,
    roleLabel,
    // Region access
    regionAccess,
    // Legacy
    isStaff,
    isAdmin,
    isSuperAdmin,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

// Helper to convert Firebase error codes to user-friendly messages
function getErrorMessage(code: string): string {
  switch (code) {
    case "auth/user-not-found":
      return "No account found with this email address.";
    case "auth/wrong-password":
      return "Incorrect password. Please try again.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/weak-password":
      return "Password should be at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many failed attempts. Please try again later.";
    case "auth/network-request-failed":
      return "Network error. Please check your connection.";
    case "auth/popup-closed-by-user":
      return "Sign in was cancelled.";
    default:
      return "An error occurred. Please try again.";
  }
}

export default AuthContext;
