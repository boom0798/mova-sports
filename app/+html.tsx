import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>MOVA — Move. Meet. Belong.</title>
        <meta name="theme-color" content="#F4F5F1" />
        <meta name="description" content="Move. Meet. Belong. Social sports for Davao and Tagum." />
        <meta property="og:title" content="MOVA — Move. Meet. Belong." />
        <meta property="og:description" content="Move. Meet. Belong. Social sports for Davao and Tagum." />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="MOVA" />
        <meta property="og:url" content="https://mova-davao.netlify.app/" />
        <meta property="og:locale" content="en_PH" />
        <meta property="og:image" content="https://mova-davao.netlify.app/og.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="MOVA lime mark on a pale green background" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="MOVA — Move. Meet. Belong." />
        <meta name="twitter:description" content="Move. Meet. Belong. Social sports for Davao and Tagum." />
        <meta name="twitter:image" content="https://mova-davao.netlify.app/og.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@1,700;1,800&family=Fraunces:opsz,wght@9..144,560;9..144,700&family=Outfit:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: 'html, body, #root { height: 100%; background: #F4F5F1; color-scheme: light; } body { margin: 0; }',
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
