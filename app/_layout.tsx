import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { AppProvider } from '../src/state/AppContext';
import { AuthGateProvider } from '../src/state/AuthGate';
import { CrashScreen } from '../src/ui/CrashScreen';
import { colors } from '../src/ui/theme';

class Boundary extends Component<{ children: ReactNode }, { error: unknown; failed: boolean }> {
  state = { error: null as unknown, failed: false };

  static getDerivedStateFromError(error: unknown) {
    return { error, failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // Hook a crash reporter in here (for example Sentry) once the project has one.
    console.error('MOVA crashed', error, info.componentStack);
  }

  private reset = () => this.setState({ error: null, failed: false });

  private home = () => {
    this.reset();
    try {
      router.replace('/');
    } catch {
      // The router is not mounted yet; resetting already re-renders from the start.
    }
  };

  render() {
    if (this.state.failed) {
      return <CrashScreen error={this.state.error} onRetry={this.reset} onHome={this.home} />;
    }
    return this.props.children;
  }
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts(Ionicons.font);
  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  return (
    <Boundary>
      <AppProvider>
        <AuthGateProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="sign-in" />
            <Stack.Screen name="sign-up" />
            <Stack.Screen name="(main)" />
          </Stack>
        </AuthGateProvider>
      </AppProvider>
    </Boundary>
  );
}
