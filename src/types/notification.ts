export interface NotificationLogEntry {
  id: string;
  source: 'foreground' | 'tap' | 'cold-start';
  title: string;
  body: string;
  data: Record<string, unknown>;
  targetScreen: string;
  timestamp: string;
}

export interface ScheduledNotificationItem {
  id: string;
  title: string;
  body: string;
}

export interface PushRegistrationResult {
  token: string | null;
  errorReason?: string;
}
