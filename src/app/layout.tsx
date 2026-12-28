import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/ibm-plex-sans/standard.css';
import '@fontsource-variable/ibm-plex-sans/standard-italic.css';
import './globals.css';
import { siteConfig } from '@/config/siteConfig';
import { THEME_SCRIPT } from '@/theme/theme';

export const metadata: Metadata = {
  title: siteConfig.name,
  description: siteConfig.description,
  applicationName: siteConfig.name,
};

export const viewport: Viewport = { colorScheme: 'dark light' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // The script sets data-theme before React starts, so the attribute may differ from the server's.
    <html lang="en" data-theme="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
