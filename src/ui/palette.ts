// MOVA's light theme: white cards on a soft off-white page, near-black text, and the brand lime (#BEE639) as the one bright accent.
// Lime is too light to read as text on white, so it fills buttons, chips and highlights with dark text on top,
// and a deeper green carries links, icons and small accent text. Strava orange (#FC5200) fills banners so screens
// feel warm and balanced; text on it is near-black, because white on that orange is too faint to read at small sizes.
// Gold keeps one job.
export const colors = {
  // Page, cards, and sunken fields. Sheets and bars float above on white with a soft shadow.
  bg: '#F4F5F1',
  bgRaised: '#FFFFFF',
  bgSunken: '#ECEEE8',
  bgSheet: '#FFFFFF',
  line: '#E3E6DE',
  text: '#111311',
  muted: '#5E655A',
  // Soft lime: quiet highlights such as a banner or a selected filter that should not shout.
  lime: '#EEF6DA',
  limeInk: '#33550A',
  // The one strong accent: main buttons, the selected tab pill, chosen times. Always with dark text on it.
  primary: '#BEE639',
  primaryInk: '#111311',
  // Deep green for accent text and icons on white (links, kickers, active tab icon).
  brand: '#3F6B0A',
  // Strava orange, for banners: big announcement cards and calls to act. Always near-black text and icons on it.
  orange: '#FC5200',
  orangeInk: '#111311',
  orangeSoft: '#FFEDE3',
  orangeLine: '#FFC9AD',
  // A deeper shade of the same orange for text and icons on white or on the soft orange.
  orangeText: '#B83C00',
  // Coral is that deeper orange: live games, the last spots in a session, and urgent alerts or errors.
  coral: '#B83C00',
  coralSoft: '#FEF1EC',
  danger: '#B83C00',
  // Gold: MOVA Plus, badges and streak milestones only, so it feels earned.
  gold: '#7D5F24',
  goldSoft: '#F7F0E1',
  goldLine: '#E4D3AC',
  goldInk: '#FFFFFF',
  warn: '#8A5A00',
  chip: '#FFFFFF',
  link: '#3F6B0A',
  // Borders of things you type in or tap (fields, chips, outline buttons). 3:1 on cards.
  field: '#8C9387',
  // Feature panels (the ask card, the court owner card, the shop hero): a deep near-black card that pops on the light page.
  panel: '#151915',
  panelLine: '#2B3329',
  onDark: '#FFFFFF',
  onDarkMuted: '#C9CDC4',
  // Hours that are past or closed, and photo placeholders.
  off: '#F0F1ED',
  offLine: '#E3E6DE',
  offText: '#6E7569',
  photoBg: '#E6E9E2',
  warnBg: '#FBF1DC',
  // Dims a photo so white text on it stays readable.
  scrim: 'rgba(5, 6, 5, 0.55)',
  backdrop: 'rgba(17, 19, 17, 0.42)',
};
