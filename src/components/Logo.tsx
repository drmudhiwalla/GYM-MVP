'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Logo() {
  const pathname = usePathname();
  const [opacity, setOpacity] = useState(1);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const fade = Math.max(0, 1 - scrollY / 150);
      setOpacity(fade);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (
    pathname === '/' ||
    pathname === '/registered' ||
    pathname === '/gym/dashboard' ||
    pathname === '/gym/login' ||
    pathname.startsWith('/screening')
  ) {
    return null;
  }

  return (
    <Link
      href="/"
      className="text-logo"
      style={{
        textDecoration: 'none',
        opacity,
        pointerEvents: opacity <= 0.05 ? 'none' : 'auto',
      }}
    >
      <div className="logo-title">DrMudhiwalla</div>
      <div className="logo-subtitle">HealthTech <span className="pvt-ltd">Pvt Ltd</span></div>
    </Link>
  );
}
