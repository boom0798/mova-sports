import { Redirect } from 'expo-router';
import { paidOnly } from '../../src/ui/paidOnly';

function Venues() {
  return <Redirect href="/(main)/(tabs)/courts" />;
}

export default paidOnly(Venues);
