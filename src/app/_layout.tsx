import { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { Stack, useRouter, type Href } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { NotificationProvider, useNotificationCenter } from '@/context/NotificationContext';
import { COLORS } from '@/constants/styles';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

function extractTargetScreen(data: Record<string, unknown> | undefined): string {
  const rawScreen = typeof data?.screen === 'string' ? data.screen.trim() : '';
  if (!rawScreen || rawScreen === '/') {
    return '/';
  }
  return rawScreen.startsWith('/') ? rawScreen : `/${rawScreen}`;
}

function RootNavigator() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const { recordNotificationEvent, pendingRoute, setPendingRoute } = useNotificationCenter();

  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);
  const lastHandledNotificationId = useRef<string | null>(null);
  const authStateRef = useRef({ isLoading, hasUser: Boolean(user) });

  useEffect(() => {
    authStateRef.current = { isLoading, hasUser: Boolean(user) };
  }, [isLoading, user]);

  const navigateToScreen = useCallback(
    (targetScreen: string) => {
      if (targetScreen === '/') {
        router.replace('/');
      } else {
        router.push(targetScreen as Href);
      }
    },
    [router]
  );

  const routeToMissionScreen = useCallback(
    (response: Notifications.NotificationResponse, source: 'tap' | 'cold-start') => {
      const notificationId = response.notification.request.identifier;
      if (lastHandledNotificationId.current === notificationId) {
        return;
      }
      lastHandledNotificationId.current = notificationId;

      const content = response.notification.request.content;
      const data = (content.data ?? {}) as Record<string, unknown>;
      const targetScreen = extractTargetScreen(data);

      recordNotificationEvent({
        id: notificationId,
        source,
        title: content.title ?? '(Tanpa Judul)',
        body: content.body ?? '',
        data,
        targetScreen,
        timestamp: new Date().toLocaleTimeString('id-ID'),
      });

      const { isLoading: authLoading, hasUser } = authStateRef.current;
      if (!authLoading && hasUser) {
        navigateToScreen(targetScreen);
      } else {
        setPendingRoute(targetScreen);
      }
    },
    [navigateToScreen, recordNotificationEvent, setPendingRoute]
  );

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let isMounted = true;

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!isMounted || !response) return;
      routeToMissionScreen(response, 'cold-start');
    });

    notificationListener.current = Notifications.addNotificationReceivedListener((notification) => {
      const content = notification.request.content;
      const data = (content.data ?? {}) as Record<string, unknown>;
      recordNotificationEvent({
        id: notification.request.identifier,
        source: 'foreground',
        title: content.title ?? '(Tanpa Judul)',
        body: content.body ?? '',
        data,
        targetScreen: extractTargetScreen(data),
        timestamp: new Date().toLocaleTimeString('id-ID'),
      });
    });

    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      routeToMissionScreen(response, 'tap');
    });

    return () => {
      isMounted = false;
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [recordNotificationEvent, routeToMissionScreen]);

  useEffect(() => {
    if (isLoading || !user || !pendingRoute) return;
    const routeToOpen = pendingRoute;
    setPendingRoute(null);
    const timer = setTimeout(() => {
      navigateToScreen(routeToOpen);
    }, 60);
    return () => clearTimeout(timer);
  }, [isLoading, user, pendingRoute, setPendingRoute, navigateToScreen]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.cream, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.green} />
        <Text style={{ color: COLORS.muted, marginTop: 12 }}>Memuat AgrobioStore...</Text>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.cream } }}>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <NotificationProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </NotificationProvider>
  );
}
