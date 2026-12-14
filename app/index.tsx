import { Redirect } from 'expo-router';
import { LoadingState, Screen } from '../src/ui/components';
import { useApp } from '../src/state/AppContext';

export default function Index() {
  const { ready } = useApp();
  if (!ready) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }
  return <Redirect href="/(main)/(tabs)" />;
}
