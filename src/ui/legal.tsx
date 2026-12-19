import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { copyrightLine, type LegalDoc } from '../legal/content';
import { Screen } from './components';
import { colors, heading, kicker, text } from './theme';

/** A plain reading page for the privacy policy, terms and account deletion. Opens signed out too, so store reviewers and the web can reach it. */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="link" style={styles.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          Back
        </Text>
        <Text style={styles.kicker}>MOVA</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {doc.title}
        </Text>
        <Text style={styles.intro}>{doc.intro}</Text>
        {doc.sections.map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>
              {section.heading}
            </Text>
            {section.body.map((line) => (
              <Text key={line} style={styles.body}>
                {line}
              </Text>
            ))}
          </View>
        ))}
        <Text style={styles.copyright}>{copyrightLine()}</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12, paddingBottom: 56 },
  back: { ...text(14, '700', colors.link), paddingVertical: 6 },
  kicker: { ...kicker(colors.brand) },
  title: { ...heading(32) },
  intro: { ...text(15, '500', colors.muted), lineHeight: 22 },
  section: { gap: 6, marginTop: 8 },
  heading: { ...text(17, '800') },
  body: { ...text(15), lineHeight: 22 },
  copyright: { ...text(12, '500', colors.muted), marginTop: 16 },
});
