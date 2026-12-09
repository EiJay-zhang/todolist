"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, api, errorMessage } from "@/lib/client-api";

export function useQuery<T>(path: string) {
  const router = useRouter();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void api<T>(path).then(
      (next) => {
        if (!active) {
          return;
        }
        setData(next);
        setError(null);
        setLoading(false);
      },
      (caught: unknown) => {
        if (!active) {
          return;
        }
        setLoading(false);
        if (caught instanceof ApiError && caught.status === 401) {
          router.push("/login");
          return;
        }
        setError(errorMessage(caught));
      },
    );
    return () => {
      active = false;
    };
  }, [path, router]);

  const reload = useCallback(async () => {
    try {
      const next = await api<T>(path);
      setData(next);
      setError(null);
      return next;
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.push("/login");
      }
      setError(errorMessage(caught));
      throw caught;
    } finally {
      setLoading(false);
    }
  }, [path, router]);

  return { data, error, loading, reload };
}
