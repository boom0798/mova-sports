import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { Component, type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { AppProvider } from '../src/state/AppContext';
import { AuthGateProvider } from '../src/state/AuthGate';
import { colors, text } from '../src/ui/theme';

class Boundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };

  static getDerivedStateFromError(error: Error) {
    return { message: error.message };
  }

  render() {
    if (this.state.message) {
      return (
        <View style={{ flex: 1, backgroundColor: colors.bg, padding: 24, justifyContent: 'center' }}>
          <Text accessibilityRole="alert" style={{ ...text(18, '700') }}>
            MOVA hit a snag
          </Text>
          <Text style={{ ...text(15, '400', colors.muted), marginTop: 8 }}>{this.state.message}</Text>
        </View>
      );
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
            <Stack.Screen name="privacy" />
            <Stack.Screen name="terms" />
            <Stack.Screen name="delete-account" />
          </Stack>
        </AuthGateProvider>
      </AppProvider>
    </Boundary>
  );
}
