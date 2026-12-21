'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/', label: 'Simulator' },
  { href: '/about', label: 'About' },
] as const;

export function Tabs() {
  const path = usePathname();
  return <TabLinks active={path} />;
}

export function TabLinks({ active }: { active?: string }) {
  return (
    <nav className="tabs" aria-label="Main">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className="tab" aria-current={active === t.href ? 'page' : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
