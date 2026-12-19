import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';
import { PAID_FEATURES } from '../domain/features';

/** A screen that asks for money. While paid features are hidden, a link or old bookmark to it lands on Home. */
export function paidOnly<P extends object>(Screen: ComponentType<P>): ComponentType<P> {
  function PaidOnly(props: P) {
    if (!PAID_FEATURES) return <Redirect href="/" />;
    return <Screen {...props} />;
  }
  PaidOnly.displayName = `PaidOnly(${Screen.displayName ?? Screen.name ?? 'Screen'})`;
  return PaidOnly;
}
