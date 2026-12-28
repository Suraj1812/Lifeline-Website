import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { ShieldX } from "lucide-react";
import { Permission } from "@/types/roles";
import { useAuth } from "@/contexts/AuthContext";

interface PermissionGateProps {
  children: ReactNode;
  permissions: Permission[];
  requireAll?: boolean;
  fallback?: ReactNode;
  redirectTo?: string;
}

export default function PermissionGate({
  children,
  permissions,
  requireAll = false,
  fallback,
  redirectTo,
}: PermissionGateProps) {
  const { hasAnyPermission, hasAllPermissions, loading, hasAnyAdminRole } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!hasAnyAdminRole) {
    return <Navigate to="/admin/login" replace />;
  }

  const hasAccess = requireAll
    ? hasAllPermissions(permissions)
    : hasAnyPermission(permissions);

  if (!hasAccess) {
    if (redirectTo) return <Navigate to={redirectTo} replace />;
    if (fallback) return <>{fallback}</>;
    return <AccessDenied />;
  }

  return <>{children}</>;
}

function AccessDenied() {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4">
      <ShieldX className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-4" />
      <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
        Access Restricted
      </h2>
      <p className="text-gray-500 dark:text-gray-400 text-center max-w-md">
        You don't have the required permissions to access this section.
        Contact your administrator if you believe this is an error.
      </p>
    </div>
  );
}
