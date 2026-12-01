'use client';
import { usePathname } from 'next/navigation';

/** 메뉴(경로)별 포인트 컬러: globals.css의 [data-f="…"] 가 --accent 를 덮어쓴다. */
export default function FeatureTheme({ children }: { children: React.ReactNode }) {
  const seg = (usePathname() || '/').split('/')[1] || 'hub';
  return <div data-f={seg}>{children}</div>;
}
