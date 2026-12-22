"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { apiFetch } from "@/client/apiFetch";
import { useLiveOrders, type ConnectionStatus } from "@/client/liveOrders";
import { playNewOrderChime } from "@/client/soundPlayer";

type StatsPayload = {
  newUnviewed: number;
};

type SyncHandler = () => Promise<void>;

type DashboardRealtimeContextValue = {
  status: ConnectionStatus;
  realtimeEnabled: boolean;
  unviewedCount: number;
  setUnviewedCount: (count: number) => void;
  registerSyncHandler: (handler: SyncHandler) => () => void;
  triggerSyncNow: () => Promise<void>;
};

const DashboardRealtimeContext = createContext<DashboardRealtimeContextValue | null>(null);

export function useDashboardRealtime(): DashboardRealtimeContextValue {
  const ctx = useContext(DashboardRealtimeContext);
  if (!ctx) {
    return {
      status: "offline",
      realtimeEnabled: false,
      unviewedCount: 0,
      setUnviewedCount: () => undefined,
      registerSyncHandler: () => () => undefined,
      triggerSyncNow: async () => undefined,
    };
  }
  return ctx;
}

export function DashboardRealtimeProvider({
  storeId,
  storeName,
  realtimeEnabled,
  initialNewUnviewed,
  children,
}: {
  storeId: string;
  storeName: string;
  realtimeEnabled: boolean;
  initialNewUnviewed: number;
  children: React.ReactNode;
}) {
  const { getToken } = useAuth();
  const router = useRouter();
  const [unviewedCount, setUnviewedCount] = useState(initialNewUnviewed);
  const customSyncRef = useRef<SyncHandler | null>(null);
  const unviewedRef = useRef(initialNewUnviewed);

  useEffect(() => {
    unviewedRef.current = unviewedCount;
  }, [unviewedCount]);

  useEffect(() => {
    const baseTitle = `QR Xerox · ${storeName}`;
    document.title = unviewedCount > 0 ? `(${unviewedCount}) New orders · ${storeName}` : baseTitle;
  }, [unviewedCount, storeName]);

  const registerSyncHandler = useCallback((handler: SyncHandler) => {
    customSyncRef.current = handler;
    return () => {
      if (customSyncRef.current === handler) {
        customSyncRef.current = null;
      }
    };
  }, []);

  const handleSync = useCallback(async () => {
    if (customSyncRef.current) {
      await customSyncRef.current();
      return;
    }

    const stats = await apiFetch<StatsPayload>("/api/dashboard/stats");
    const prev = unviewedRef.current;
    setUnviewedCount(stats.newUnviewed);
    if (stats.newUnviewed > prev) {
      playNewOrderChime();
      toast.info("New print order received", {
        action: {
          label: "View",
          onClick: () => router.push("/dashboard/orders?status=NEW"),
        },
      });
    }
    router.refresh();
  }, [router]);

  const fetchSupabaseJwt = useCallback(async () => {
    try {
      return await getToken({ template: "supabase" });
    } catch {
      return null;
    }
  }, [getToken]);

  const { status, triggerSyncNow } = useLiveOrders({
    storeId,
    realtimeEnabled,
    onSync: handleSync,
    getToken: fetchSupabaseJwt,
  });

  const value = useMemo<DashboardRealtimeContextValue>(
    () => ({
      status,
      realtimeEnabled,
      unviewedCount,
      setUnviewedCount,
      registerSyncHandler,
      triggerSyncNow,
    }),
    [status, realtimeEnabled, unviewedCount, registerSyncHandler, triggerSyncNow],
  );

  return (
    <DashboardRealtimeContext.Provider value={value}>{children}</DashboardRealtimeContext.Provider>
  );
}
