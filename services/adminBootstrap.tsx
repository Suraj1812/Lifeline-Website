import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

const API_URL = import.meta.env.VITE_API_URL || '/api';

export interface AdminFeatureFlags {
  campaign_dashboard_v2: boolean;
  campaign_dashboard_v2_retry_grouping: boolean;
}

export interface AdminBootstrap {
  features: AdminFeatureFlags;
  adminRoles: string[];
}

interface AdminBootstrapState {
  loading: boolean;
  error: string | null;
  data: AdminBootstrap | null;
  refresh: () => Promise<void>;
}

const DEFAULT_BOOTSTRAP: AdminBootstrap = {
  features: {
    campaign_dashboard_v2: false,
    campaign_dashboard_v2_retry_grouping: false,
  },
  adminRoles: [],
};

const AdminBootstrapContext = createContext<AdminBootstrapState>({
  loading: true,
  error: null,
  data: DEFAULT_BOOTSTRAP,
  refresh: async () => undefined,
});

async function fetchBootstrap(): Promise<AdminBootstrap> {
  const { auth } = await import('./firebase');
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}/admin-access/bootstrap`, { headers });
  if (!res.ok) {
    throw new Error(`bootstrap failed: ${res.status}`);
  }
  const body = (await res.json()) as AdminBootstrap;
  return {
    features: {
      campaign_dashboard_v2: Boolean(body.features?.campaign_dashboard_v2),
      campaign_dashboard_v2_retry_grouping: Boolean(
        body.features?.campaign_dashboard_v2_retry_grouping,
      ),
    },
    adminRoles: Array.isArray(body.adminRoles) ? body.adminRoles : [],
  };
}

export function AdminBootstrapProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AdminBootstrap | null>(null);

  const refresh = useMemo(
    () => async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchBootstrap();
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'bootstrap fetch failed');
        setData(DEFAULT_BOOTSTRAP);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<AdminBootstrapState>(
    () => ({ loading, error, data, refresh }),
    [loading, error, data, refresh],
  );

  return (
    <AdminBootstrapContext.Provider value={value}>
      {children}
    </AdminBootstrapContext.Provider>
  );
}

export function useAdminBootstrap(): AdminBootstrapState {
  return useContext(AdminBootstrapContext);
}

export function useFeatureFlag(flag: keyof AdminFeatureFlags): boolean {
  const { data } = useAdminBootstrap();
  return Boolean(data?.features[flag]);
}
