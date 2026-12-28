import React from "react";
import { Package, ShoppingCart, Users, FileText, Inbox } from "lucide-react";
import Button from "./Button";

type EmptyStateType = "products" | "orders" | "users" | "documents" | "default";

interface EmptyStateProps {
  type?: EmptyStateType;
  title?: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  icon?: React.ReactNode;
  className?: string;
}

const typeConfig: Record<EmptyStateType, { icon: React.ElementType; title: string; description: string }> = {
  products: {
    icon: Package,
    title: "No products found",
    description: "Get started by adding your first product",
  },
  orders: {
    icon: ShoppingCart,
    title: "No orders yet",
    description: "Orders will appear here once customers start purchasing",
  },
  users: {
    icon: Users,
    title: "No users found",
    description: "Users will appear here once they sign up",
  },
  documents: {
    icon: FileText,
    title: "No documents found",
    description: "Upload documents to see them here",
  },
  default: {
    icon: Inbox,
    title: "Nothing here yet",
    description: "There's no data to display at the moment",
  },
};

export default function EmptyState({
  type = "default",
  title,
  description,
  action,
  icon,
  className = "",
}: EmptyStateProps) {
  const config = typeConfig[type];
  const Icon = config.icon;

  return (
    <div className={`flex flex-col items-center justify-center py-12 px-4 ${className}`}>
      <div className="w-16 h-16 bg-gray-100 dark:bg-dark-bgTertiary rounded-full flex items-center justify-center mb-4">
        {icon || <Icon className="w-8 h-8 text-gray-400" />}
      </div>
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
        {title || config.title}
      </h3>
      <p className="text-gray-500 dark:text-gray-400 text-center max-w-sm mb-6">
        {description || config.description}
      </p>
      {action && (
        <Button onClick={action.onClick} variant="primary">
          {action.label}
        </Button>
      )}
    </div>
  );
}
