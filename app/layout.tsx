import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import { SessionProvider } from '@/components/shell/session';
import { WorkProvider } from '@/lib/work/store';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Meridian — Tax Platform',
  description: 'A prototype client and CPA tax platform. All data is simulated.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full`}>
      <body className="min-h-full">
        <Suspense fallback={null}>
          <SessionProvider>
            <WorkProvider>{children}</WorkProvider>
          </SessionProvider>
        </Suspense>
      </body>
    </html>
  );
}
