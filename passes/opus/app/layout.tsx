import type { Metadata } from 'next';
import { Pixelify_Sans } from 'next/font/google';
import localFont from 'next/font/local';
import Link from 'next/link';
import { Suspense } from 'react';
import { Sprite } from '@/components/sprite';
import { TabLinks, Tabs } from '@/components/tabs';
import { APP_NAME } from '@/lib/config';
import './globals.css';

const pixelify = Pixelify_Sans({ variable: '--font-pixelify', subsets: ['latin'], weight: ['400', '500', '600', '700'] });
// Pixelify Sans draws 5 almost like S, which hurts prices and scores. VT323 (OFL, app/fonts)
// supplies the digits inside pixel-font text, and whole numbers in tables and the score.
const digits = localFont({
  src: './fonts/VT323-latin.woff2',
  variable: '--font-digits',
  adjustFontFallback: false,
  declarations: [
    { prop: 'unicode-range', value: 'U+0030-0039' },
    { prop: 'size-adjust', value: '118%' },
  ],
});
const vt323 = localFont({ src: './fonts/VT323-latin.woff2', variable: '--font-vt323', adjustFontFallback: false });

export const metadata: Metadata = {
  title: APP_NAME,
  description: 'Run a taco truck for six days with AI agents: set the strategy, haggle with AI customers and compare the profit.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${pixelify.variable} ${digits.variable} ${vt323.variable}`}>
      <body>
        <header className="topbar">
          <div className="wrap topbar-inner">
            <Link href="/" className="brand">
              <Sprite name="truckYou" scale={1} />
              <span className="brand-name">{APP_NAME}</span>
            </Link>
            <Suspense fallback={<TabLinks />}>
              <Tabs />
            </Suspense>
          </div>
        </header>
        <main>
          <div className="wrap">{children}</div>
        </main>
      </body>
    </html>
  );
}
