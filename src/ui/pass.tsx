import { StyleSheet, Text, View } from 'react-native';
import type { Pass } from '../domain/pass';
import { BrandLockup } from './brand';
import { Icon } from './components';
import { PressScale } from './motion';
import { PassQr } from './qr';
import { colors, glow, heading, kicker, lift, text } from './theme';

function Perforation() {
  return (
    <View style={styles.perf}>
      <View style={[styles.notch, styles.notchLeft]} />
      <View style={styles.dash} />
      <View style={[styles.notch, styles.notchRight]} />
    </View>
  );
}

/** A boarding-pass style ticket. Full size shows the QR; compact is the stub you tap in the wallet. */
export function BoardingPass({ pass, checkedIn = false, compact = false, onPress }: { pass: Pass; checkedIn?: boolean; compact?: boolean; onPress?: () => void }) {
  const body = (
    <View style={[styles.pass, checkedIn && styles.passIn, lift]}>
      <View style={styles.top}>
        <View style={styles.topRow}>
          <BrandLockup />
          <Text style={styles.admit}>{pass.kind === 'session' ? 'Admit one' : 'Court'}</Text>
        </View>
        <Text style={kicker(colors.brand)}>{pass.sport}</Text>
        <Text style={heading(compact ? 26 : 34)} numberOfLines={2}>
          {pass.title}
        </Text>
        <View style={styles.rows}>
          {pass.rows.slice(0, compact ? 2 : 4).map((row) => (
            <View key={row.label} style={styles.cell}>
              <Text style={kicker()}>{row.label}</Text>
              <Text style={styles.value} numberOfLines={1}>
                {row.value}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <Perforation />
      <View style={styles.bottom}>
        {compact ? (
          <View style={styles.stubRow}>
            <View style={styles.flex}>
              <Text style={kicker()}>Ref</Text>
              <Text style={styles.ref}>{pass.reference}</Text>
            </View>
            {checkedIn ? (
              <View style={styles.inPill}>
                <Icon name="checkmark-circle" size={16} color={colors.primaryInk} />
                <Text style={styles.inText}>Checked in</Text>
              </View>
            ) : (
              <View style={styles.open}>
                <Text style={styles.openText}>{pass.qr ? 'Show pass' : 'View'}</Text>
                <Icon name="chevron-forward" size={16} color={colors.brand} />
              </View>
            )}
          </View>
        ) : pass.qr ? (
          <View style={styles.qrWrap}>
            <View style={[styles.qrCard, checkedIn && styles.qrDim]}>
              <PassQr value={pass.qr} size={188} />
            </View>
            {checkedIn ? (
              <View style={[styles.stamp, glow]}>
                <Icon name="checkmark" size={26} color={colors.primaryInk} />
                <Text style={styles.stampText}>Checked in</Text>
              </View>
            ) : null}
            <Text style={styles.qrNote}>{checkedIn ? 'You are in. Have a great session.' : 'Show this to the host at the door.'}</Text>
            <Text style={styles.ref}>{pass.reference}</Text>
          </View>
        ) : (
          <View style={styles.stubRow}>
            <View style={styles.flex}>
              <Text style={kicker()}>Booking ref</Text>
              <Text style={styles.ref}>{pass.reference}</Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
  if (!onPress) return body;
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={`${pass.title}, ${pass.rows.map((row) => `${row.label} ${row.value}`).join(', ')}${checkedIn ? ', checked in' : ''}`} onPress={onPress}>
      {body}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pass: { backgroundColor: colors.bgRaised, borderRadius: 24, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  passIn: { borderColor: colors.primary },
  top: { padding: 18, gap: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  admit: { ...kicker(colors.muted), borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
  rows: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6, rowGap: 12 },
  cell: { width: '50%', gap: 3, paddingRight: 8 },
  value: { ...text(15, '800') },
  perf: { height: 24, justifyContent: 'center' },
  dash: { marginHorizontal: 18, borderTopWidth: 2, borderColor: colors.line, borderStyle: 'dashed' },
  notch: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: colors.bg, top: 0 },
  notchLeft: { left: -12 },
  notchRight: { right: -12 },
  bottom: { padding: 18, paddingTop: 10 },
  stubRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ref: { ...text(16, '800', colors.text), letterSpacing: 2 },
  open: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  openText: { ...text(14, '800', colors.brand) },
  inPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  inText: { ...text(13, '800', colors.primaryInk) },
  qrWrap: { alignItems: 'center', gap: 10 },
  qrCard: { backgroundColor: colors.bgRaised, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.line },
  qrDim: { opacity: 0.35 },
  stamp: { position: 'absolute', top: 70, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, transform: [{ rotate: '-8deg' }] },
  stampText: { ...heading(22, colors.primaryInk) },
  qrNote: { ...text(14, '600', colors.muted), textAlign: 'center' },
});
