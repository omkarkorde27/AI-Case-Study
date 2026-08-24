import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Inter_Tight, JetBrains_Mono } from 'next/font/google';
import { SessionProvider } from '@/components/shell/session';
import { WorkProvider } from '@/lib/work/store';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';

// Inter Tight over Inter: the tighter default fit reads as deliberate at UI
// sizes and sidesteps the default-framework look. Loaded through next/font so
// both faces are self-hosted — no third-party request, no flash of fallback.
const sans = Inter_Tight({ variable: '--font-inter-tight', subsets: ['latin'] });
const mono = JetBrains_Mono({ variable: '--font-jetbrains-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Meridian — Tax Platform',
  description: 'A prototype client and CPA tax platform. All data is simulated.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full`}>
      <body className="min-h-full">
        <Suspense fallback={null}>
          <SessionProvider>
            <WorkProvider>{children}</WorkProvider>
          </SessionProvider>
        </Suspense>
        <Analytics />
      </body>
    </html>
  );
}
