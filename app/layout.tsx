import type { Metadata, Viewport } from 'next';
import './globals.css';
import FeatureTheme from '@/components/FeatureTheme';

export const metadata: Metadata = { title: '자취방 허브', description: '커피·음식 레시피와 자취방 기록' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: [{ media: '(prefers-color-scheme: light)', color: '#dbe6ff' }, { media: '(prefers-color-scheme: dark)', color: '#121530' }], viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="ko"><body><FeatureTheme>{children}</FeatureTheme></body></html>);
}
