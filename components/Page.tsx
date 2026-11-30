'use client';
import Link from 'next/link';

export default function Page({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <>
      <div className="top"><div className="top-in"><h1><Link href="/" aria-label="허브로" style={{ color: 'inherit', textDecoration: 'none' }}>←</Link> {title}</h1>{sub && <small>{sub}</small>}</div></div>
      <main>{children}</main>
    </>
  );
}
export const Chip = ({ on, onClick, children }: { on?: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button className={`chip${on ? ' on' : ''}`} style={{ minHeight: 28, padding: '2px 10px', fontSize: 13 }} onClick={onClick}>{children}</button>
);
