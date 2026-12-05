'use client';

import { useRef, type ReactNode } from 'react';

export default function SectionMenu({ children }: { children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  function close() {
    if (menu.current) menu.current.open = false;
  }
  return <details ref={menu} className="store-mobile-nav" onKeyDown={(event) => {
    if (event.key === 'Escape') {
      close();
      menu.current?.querySelector('summary')?.focus();
    }
  }}>
    <summary><span>Sections</span></summary>
    <nav aria-label="Storefront sections" onClick={(event) => {
      if (event.target instanceof Element && event.target.closest('a')) close();
    }}>{children}</nav>
  </details>;
}
