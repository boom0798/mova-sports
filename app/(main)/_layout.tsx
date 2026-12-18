import { router, Stack, type ErrorBoundaryProps } from 'expo-router';
import { CrashScreen } from '../../src/ui/CrashScreen';
import { LoadingState, Screen } from '../../src/ui/components';
import { useApp } from '../../src/state/AppContext';
import { colors } from '../../src/ui/theme';

// Expo Router shows this in place of a screen that crashed, so the rest of the app keeps working.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <CrashScreen error={error} onRetry={() => void retry()} onHome={() => router.replace('/')} />;
}

export default function MainLayout() {
  const { ready } = useApp();
  if (!ready) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerBackButtonDisplayMode: 'minimal',
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="inbox" options={{ title: 'Inbox' }} />
      <Stack.Screen name="chats" options={{ title: 'Messages' }} />
      <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
      <Stack.Screen name="create" options={{ title: 'Create', presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="post/[id]" options={{ title: 'Post' }} />
      <Stack.Screen name="share/[id]" options={{ title: 'Share result' }} />
      <Stack.Screen name="community/new" options={{ title: 'New community' }} />
      <Stack.Screen name="community/[id]" options={{ title: 'Community' }} />
      <Stack.Screen name="event/[id]" options={{ title: 'Session' }} />
      <Stack.Screen name="user/[id]" options={{ title: 'Player' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="check-in/[id]" options={{ title: 'Check in' }} />
      <Stack.Screen name="passes" options={{ title: 'Passes' }} />
      <Stack.Screen name="pass/[id]" options={{ title: 'Your pass' }} />
      <Stack.Screen name="moderation" options={{ title: 'Moderation' }} />
      <Stack.Screen name="media" options={{ title: 'Edit photo' }} />
      <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
      <Stack.Screen name="venues" options={{ title: 'Courts' }} />
      <Stack.Screen name="court/[id]" options={{ title: 'Book a court' }} />
      <Stack.Screen name="owner" options={{ title: 'Court dashboard' }} />
      <Stack.Screen name="race/[id]" options={{ title: 'Tickets' }} />
      <Stack.Screen name="plus" options={{ title: 'MOVA Plus' }} />
      <Stack.Screen name="product/[slug]" options={{ title: 'Product' }} />
    </Stack>
  );
}
