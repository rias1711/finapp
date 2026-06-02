"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useEffect, useRef } from "react";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/lib/stores/auth.store";

function AuthInit({ children }: { children: React.ReactNode }) {
  const { setUser, setLoading } = useAuthStore();
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    apiClient.auth
      .me()
      .then(({ user }) => setUser(user))
      .catch(() => {
        setUser(null);
        useAuthStore.persist.clearStorage();
      })
      .finally(() => setLoading(false));
  }, [setUser, setLoading]);

  return <>{children}</>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = useRef(
    new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 1000 * 60 * 2, // 2 minutes
          retry: 1,
          refetchOnWindowFocus: false,
        },
      },
    })
  ).current;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthInit>{children}</AuthInit>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
