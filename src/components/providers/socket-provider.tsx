"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  connectSocket,
  disconnectSocket,
  getConnectionStatus,
  onConnectionStatusChange,
  type ConnectionStatus,
} from "@/lib/realtime/socket-client";

type SocketContextValue = {
  status: ConnectionStatus;
};

const SocketContext = createContext<SocketContextValue>({ status: "idle" });

type SocketProviderProps = {
  children: React.ReactNode;
  /** Auto-connect on mount (default: true). */
  autoConnect?: boolean;
};

/**
 * Provides Socket.io connection status to the React tree.
 * The socket singleton is shared — individual hooks manage room subscriptions.
 */
export function SocketProvider({ children, autoConnect = true }: SocketProviderProps) {
  const [status, setStatus] = useState<ConnectionStatus>("idle");

  useEffect(() => {
    const unsub = onConnectionStatusChange(setStatus);
    if (autoConnect) connectSocket();
    setStatus(getConnectionStatus());

    return () => {
      unsub();
      disconnectSocket();
    };
  }, [autoConnect]);

  return <SocketContext.Provider value={{ status }}>{children}</SocketContext.Provider>;
}

export function useSocketStatus(): SocketContextValue {
  return useContext(SocketContext);
}
