import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from './AppContext';
import { Button } from '../ui/components';
import { colors, text } from '../ui/theme';

type Pending = (() => void) | null;

interface AuthGateValue {
  requireAuth: (run?: () => void) => boolean;
}

const AuthGateContext = createContext<AuthGateValue | null>(null);

export function AuthGateProvider({ children }: { children: ReactNode }) {
  const { user } = useApp();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<Pending>(null);

  const requireAuth = useCallback(
    (run?: () => void) => {
      if (user) {
        run?.();
        return true;
      }
      setPending(() => run ?? null);
      setOpen(true);
      return false;
    },
    [user],
  );

  const close = useCallback(() => {
    setOpen(false);
    setPending(null);
  }, []);

  const value = useMemo(() => ({ requireAuth }), [requireAuth]);

  return (
    <AuthGateContext.Provider value={value}>
      {children}
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={close} accessibilityRole="button" accessibilityLabel="Dismiss" />
          <View style={styles.sheet} accessibilityViewIsModal>
            <Text style={styles.title}>Create an account to continue</Text>
            <Text style={styles.body}>You can keep browsing feeds, courts, and events. Join, cheer, book, create, or message once you have an account.</Text>
            <Button
              label="Create an account"
              onPress={() => {
                close();
                router.push('/sign-up');
              }}
            />
            <Button
              label="Sign in"
              tone="soft"
              onPress={() => {
                close();
                router.push('/sign-in');
              }}
            />
            <Button label="Keep browsing" tone="ghost" onPress={close} />
            {pending ? <Text style={styles.hint}>After you sign in, try that action again.</Text> : null}
          </View>
        </View>
      </Modal>
    </AuthGateContext.Provider>
  );
}

export function useAuthGate(): AuthGateValue {
  const value = useContext(AuthGateContext);
  if (!value) throw new Error('useAuthGate must be used inside AuthGateProvider');
  return value;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 19, 17, 0.42)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  sheet: {
    backgroundColor: colors.bg,
    borderRadius: 24,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
    zIndex: 1,
  },
  title: { ...text(20, '700') },
  body: { ...text(15, '400', colors.muted), lineHeight: 22 },
  hint: { ...text(12, '500', colors.muted), marginTop: 2 },
});
