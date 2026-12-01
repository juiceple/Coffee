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

export const Badge = ({ tone, children }: { tone?: 'hot' | 'warn' | 'ok' | 'soft'; children: React.ReactNode }) => (
  <span className={`badge${tone ? ' ' + tone : ''}`}>{children}</span>
);
/** 세그먼트 탭 (iOS 스타일) */
export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label?: string }) {
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {options.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}
export const Empty = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => (
  <div className="empty card"><span className="empty-ic" aria-hidden>{icon}</span><p>{children}</p></div>
);
