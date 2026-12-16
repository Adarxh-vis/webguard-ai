import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { env } from "@/config/env";
import { WS_RECONNECT } from "@/config/constants";
import { queryKeys } from "@/lib/api/queryKeys";
import { AUDIT_STAGES } from "@/config/constants";
import { getStoredToken, http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import type { LiveLogEntry, LiveScanProgress } from "../types";
import type { ScanStatus, WsMessage } from "@/types/common";

interface UseScanProgressSocketOptions {
  scanId: string | null;
  enabled?: boolean;
  onComplete?: () => void;
  onFailed?: () => void;
}

interface UseScanProgressSocketReturn {
  progress: LiveScanProgress | null;
  logs: LiveLogEntry[];
  connected: boolean;
  error: string | null;
}

function buildInitialStages(): LiveScanProgress["stages"] {
  return AUDIT_STAGES.map((stage) => ({
    key: stage.key,
    label: stage.label,
    status: "pending" as const,
  }));
}

export function useScanProgressSocket({
  scanId,
  enabled = true,
  onComplete,
  onFailed,
}: UseScanProgressSocketOptions): UseScanProgressSocketReturn {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<LiveScanProgress | null>(null);
  const [logs, setLogs] = useState<LiveLogEntry[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const onFailedRef = useRef(onFailed);
  onFailedRef.current = onFailed;

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const shouldReconnectRef = useRef(true);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const startPolling = useCallback(() => {
    if (pollTimerRef.current || !scanId) return;

    const poll = async () => {
      try {
        const data = await http.get<{
          scan_id: string;
          status: ScanStatus;
          progress: number;
          current_stage: string | null;
          message: string | null;
        }>(ENDPOINTS.scans.status(scanId));

        if (data) {
          setProgress((prev) => ({
            scan_id: scanId,
            status: data.status,
            progress: data.progress,
            current_stage: data.current_stage ?? prev?.current_stage ?? null,
            stages: prev?.stages ?? buildInitialStages(),
            message: data.message,
          }));

          if (data.status === "COMPLETED") {
            stopPolling();
            queryClient.invalidateQueries({
              queryKey: queryKeys.scans.results(scanId),
            });
            queryClient.invalidateQueries({
              queryKey: queryKeys.scans.status(scanId),
            });
            onCompleteRef.current?.();
          } else if (data.status === "FAILED") {
            stopPolling();
            queryClient.invalidateQueries({
              queryKey: queryKeys.scans.status(scanId),
            });
            onFailedRef.current?.();
          }
        }
      } catch {
        /* ignore polling errors */
      }
    };

    poll();
    pollTimerRef.current = setInterval(poll, 3000);
  }, [scanId, queryClient, stopPolling]);

  const cleanup = useCallback(() => {
    shouldReconnectRef.current = false;
    clearReconnectTimer();
    stopPolling();
    if (wsRef.current) {
      try {
        wsRef.current.close(1000, "cleanup");
      } catch {
        /* noop */
      }
      wsRef.current = null;
    }
    setConnected(false);
  }, [clearReconnectTimer, stopPolling]);

  const connect = useCallback(() => {
    if (!scanId || !shouldReconnectRef.current) return;

    const token = getStoredToken();
    const tokenParam = token ? `?token=${encodeURIComponent(token)}` : "";
    const baseWs = env.wsUrl.replace(/\/$/, "");
    const url = `${baseWs}/ws/scans/${scanId}${tokenParam}`;

    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        setError(null);
        reconnectAttemptsRef.current = 0;
        stopPolling();
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as WsMessage<unknown>;

          if (message.type === "ping") {
            ws.send(JSON.stringify({ type: "pong", scan_id: scanId }));
            return;
          }

          if (message.type === "progress") {
            const data = message.data as Partial<LiveScanProgress>;
            setProgress((prev) => ({
              scan_id: scanId,
              status: (data.status ?? prev?.status ?? "RUNNING") as ScanStatus,
              progress: data.progress ?? prev?.progress ?? 0,
              current_stage: data.current_stage ?? prev?.current_stage ?? null,
              stages: data.stages ?? prev?.stages ?? buildInitialStages(),
              message: data.message ?? null,
            }));
            return;
          }

          if (message.type === "log") {
            setLogs((prev) => [...prev, message.data as LiveLogEntry]);
            return;
          }

          if (message.type === "complete") {
            setProgress((prev) =>
              prev
                ? { ...prev, status: "COMPLETED", progress: 100 }
                : prev,
            );
            queryClient.invalidateQueries({
              queryKey: queryKeys.scans.results(scanId),
            });
            queryClient.invalidateQueries({
              queryKey: queryKeys.scans.status(scanId),
            });
            shouldReconnectRef.current = false;
            stopPolling();
            ws.close(1000, "complete");
            onCompleteRef.current?.();
            return;
          }

          if (message.type === "failed") {
            const data = message.data as { status?: string; error?: string } | undefined;
            setProgress((prev) =>
              prev ? { ...prev, status: "FAILED", message: data?.error ?? prev?.message } : prev,
            );
            queryClient.invalidateQueries({
              queryKey: queryKeys.scans.status(scanId),
            });
            shouldReconnectRef.current = false;
            stopPolling();
            ws.close(1000, "failed");
            onFailedRef.current?.();
          }
        } catch {
          /* ignore malformed messages */
        }
      };

      ws.onerror = () => {
        setError("Connection error");
      };

      ws.onclose = (event) => {
        setConnected(false);
        wsRef.current = null;

        if (!shouldReconnectRef.current) return;
        if (event.code === 1000) return;

        startPolling();

        if (reconnectAttemptsRef.current >= WS_RECONNECT.maxAttempts) {
          setError("Live updates unavailable. Falling back to polling.");
          return;
        }

        const delay = Math.min(
          WS_RECONNECT.baseDelay * 2 ** reconnectAttemptsRef.current,
          WS_RECONNECT.maxDelay,
        );
        reconnectAttemptsRef.current += 1;

        clearReconnectTimer();
        reconnectTimerRef.current = setTimeout(() => connect(), delay);
      };
    } catch {
      setError("Failed to establish connection");
      startPolling();
    }
  }, [scanId, queryClient, clearReconnectTimer, startPolling, stopPolling]);

  useEffect(() => {
    if (!scanId || !enabled) return;

    shouldReconnectRef.current = true;
    setProgress({
      scan_id: scanId,
      status: "QUEUED",
      progress: 0,
      current_stage: null,
      stages: buildInitialStages(),
      message: null,
    });
    setLogs([]);
    setError(null);

    connect();

    return () => cleanup();
  }, [scanId, enabled]);

  return { progress, logs, connected, error };
}