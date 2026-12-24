'use client';

import { usePathname } from 'next/navigation';

export default function Footer() {
  const pathname = usePathname();

  if (!pathname.startsWith('/screening')) {
    return null;
  }

  return (
    <footer className="gym-dash-footer">
      <div className="gym-footer-brand">
        <span className="gym-footer-powered">Powered by</span>
        <span className="gym-footer-logo">DrMudhiwalla</span>
        <span className="gym-footer-sub">HealthTech Pvt Ltd</span>
      </div>
    </footer>
  );
}
