import legal from './legal.json';

export interface LegalSection {
  heading: string;
  body: string[];
}

export interface LegalDoc {
  title: string;
  intro: string;
  sections: LegalSection[];
}

/** The contact line every page ends with. Fill contactEmail in legal.json before a store build. */
export function contactLine(): string {
  return legal.contactEmail
    ? `Email ${legal.contactEmail} and we will answer within 7 days.`
    : 'A contact email is added here before MOVA is published in the app stores.';
}

export const LEGAL = legal;

/** The notice shown at the foot of the legal pages and in Settings. */
export function copyrightLine(year = new Date().getFullYear()): string {
  return `© ${year} ${legal.operator}. All rights reserved. MOVA and the wave mark are ${legal.operator}’s brand.`;
}

export const PRIVACY: LegalDoc = {
  title: 'Privacy policy',
  intro: `This policy explains what ${legal.appName} collects, why, who it is shared with and how to delete it. ${legal.appName} is run by ${legal.operator} in ${legal.country}. Last updated ${legal.updated}.`,
  sections: [
    {
      heading: 'What you give us',
      body: [
        'Account: your email address, password (stored hashed by our database provider), display name, username and account type (player or court owner).',
        'Profile: city, sports, bio, profile photo, cover photo, skill levels you choose, and who can see your profile.',
        'What you post: posts, photos, comments, reactions, invites you host or join, sessions and RSVPs, check-ins, messages you send in chat, kudos and reports you file.',
        'Home pin and partner area, only if you set them: used to show rough distances and to match nearby partners. Other players see a rough distance or area, never your exact pin. MOVA does not read your phone’s GPS.',
        'Push notifications, only if you turn them on: a push token for your device.',
      ],
    },
    {
      heading: 'Payments',
      body: [
        'Paid features are not live yet. When they are, payments will go through a licensed payment provider. MOVA will keep a record of what you paid for and when, but never your full card number or wallet login.',
      ],
    },
    {
      heading: 'How we use it',
      body: [
        'To run the app: show your profile and posts to the people you allow, run sessions, invites, waitlists, check-ins and chat, and send the notifications you asked for.',
        'To keep people safe: review reports, hide content that breaks the rules, and enforce blocks.',
        'We do not sell your personal data, and we do not use it for third-party advertising.',
      ],
    },
    {
      heading: 'Who we share it with',
      body: [
        'Other MOVA users see what you post and your profile, within the visibility you choose. People you block cannot see you, and you cannot see them.',
        'Service providers that run MOVA for us: Supabase (database, sign-in and file storage) and Expo (delivering push notifications). They process data only to provide their service.',
        'Authorities, only when the law requires it.',
      ],
    },
    {
      heading: 'How long we keep it',
      body: [
        'We keep your data while your account is open. When you delete your account, your profile, posts, photos, comments, RSVPs, joins, messages and push token are deleted. Records we must keep by law, such as payment records once payments are live, are kept only as long as the law requires.',
      ],
    },
    {
      heading: 'Your rights',
      body: [
        `Under the Data Privacy Act of 2012, you can ask to see, correct or delete your personal data, and object to how it is used. You can edit your profile and visibility in Settings, and delete your account there at any time.`,
        `${legal.appName} is for people aged ${legal.minimumAge} and over.`,
      ],
    },
    {
      heading: 'Contact',
      body: [contactLine()],
    },
  ],
};

export const TERMS: LegalDoc = {
  title: 'Terms of use',
  intro: `These terms apply when you use ${legal.appName}. By creating an account you agree to them. Last updated ${legal.updated}.`,
  sections: [
    {
      heading: 'Who can use MOVA',
      body: [`You must be at least ${legal.minimumAge}. Keep your password to yourself; you are responsible for what is done with your account.`],
    },
    {
      heading: 'What is not allowed',
      body: [
        'There is no tolerance for objectionable content or abusive users. Do not post or send anything that is hateful, harassing, threatening, sexual, violent, illegal, or that shares someone else’s private information.',
        'Do not impersonate others, spam, sell things that are not allowed, or try to break or misuse the app.',
        'Do not copy, scrape or bulk-download MOVA’s content or data, and do not copy, rebuild or resell the app, its design or its code, by hand or with automated tools or AI, without written permission.',
        'You can report any post or player, and block anyone. We review reports, remove content that breaks these rules, and may suspend or remove accounts that do.',
      ],
    },
    {
      heading: 'Ours',
      body: [
        `The MOVA app, its name, wave mark, design and code belong to ${legal.operator}. You may use the app; you may not copy it.`,
      ],
    },
    {
      heading: 'Your content',
      body: [
        'You own what you post. You give MOVA permission to store and show it to the people you choose, so the app can work. Delete a post or your account and we stop showing it.',
      ],
    },
    {
      heading: 'Meeting in person',
      body: [
        'MOVA helps people find sessions, invites and partners. Hosts and players are responsible for their own events and safety. Meet in public places, tell someone where you are going, and play within your limits. Rankings in MOVA count attendance unless a result is marked verified.',
      ],
    },
    {
      heading: 'Paid features',
      body: [
        'Paid features are not live yet. Before any of them go live, these terms will be updated with prices, MOVA’s fees, and refund rules, and you will see them before you pay.',
      ],
    },
    {
      heading: 'Changes and ending',
      body: [
        'We may update these terms and will show the date above when we do. You can stop using MOVA and delete your account at any time in Settings.',
      ],
    },
    {
      heading: 'Contact',
      body: [contactLine()],
    },
  ],
};

export const DELETE_ACCOUNT: LegalDoc = {
  title: 'Delete your MOVA account',
  intro: `You can delete your ${legal.appName} account and its data at any time.`,
  sections: [
    {
      heading: 'In the app',
      body: ['Open MOVA, go to You, then Settings. Under Delete account, type DELETE and tap Delete my account. Your account is removed right away.'],
    },
    {
      heading: 'Without the app',
      body: [
        legal.contactEmail
          ? `Email ${legal.contactEmail} from the address you signed up with and ask us to delete your account. We delete it within 7 days and tell you when it is done.`
          : 'A contact email for deletion requests is added here before MOVA is published in the app stores.',
      ],
    },
    {
      heading: 'What is deleted',
      body: [
        'Your sign-in, profile, photos, posts, comments, reactions, RSVPs, invite joins, chat messages, partner settings and push token. Records the law requires us to keep, such as payment records once payments are live, are kept only for as long as required.',
      ],
    },
  ],
};
