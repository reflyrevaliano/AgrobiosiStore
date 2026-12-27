import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { NotificationLogEntry } from '@/types/notification';

interface NotificationContextValue {
  expoPushToken: string;
  setExpoPushToken: (token: string) => void;
  eventLogs: NotificationLogEntry[];
  recordNotificationEvent: (entry: NotificationLogEntry) => void;
  clearEventLogs: () => void;
  pendingRoute: string | null;
  setPendingRoute: (route: string | null) => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [expoPushToken, setExpoPushToken] = useState<string>('');
  const [eventLogs, setEventLogs] = useState<NotificationLogEntry[]>([]);
  const [pendingRoute, setPendingRoute] = useState<string | null>(null);

  const recordNotificationEvent = useCallback((entry: NotificationLogEntry) => {
    setEventLogs(current => [entry, ...current].slice(0, 8));
  }, []);

  const clearEventLogs = useCallback(() => {
    setEventLogs([]);
  }, []);

  const value = useMemo<NotificationContextValue>(
    () => ({
      expoPushToken,
      setExpoPushToken,
      eventLogs,
      recordNotificationEvent,
      clearEventLogs,
      pendingRoute,
      setPendingRoute,
    }),
    [expoPushToken, eventLogs, recordNotificationEvent, clearEventLogs, pendingRoute]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotificationCenter() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotificationCenter harus digunakan di dalam NotificationProvider');
  }
  return context;
}
