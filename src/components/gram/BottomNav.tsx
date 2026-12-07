import { Link, useLocation } from '@tanstack/react-router';
import { Gamepad2, Gem, ListChecks, ShoppingBag, WalletCards, Menu, X, ArrowUpRight, House } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
const items = [
  { to: '/' as const, label: 'Home', Icon: House },
  { to: '/games' as const, label: 'Games', Icon: Gamepad2 },
  { to: '/tasks' as const, label: 'Tasks', Icon: ListChecks },
  { to: '/servers' as const, label: 'NFTs', Icon: Gem },
  { to: '/shop' as const, label: 'Shop', Icon: ShoppingBag },
  { to: '/wallet' as const, label: 'Wallet', Icon: WalletCards },
];
export function BottomNav() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  return <>
    <header className="editorial-topbar"><div className="editorial-topbar-inner">
      <Link to="/" className="editorial-brand">STONE<span>.</span></Link>
      <nav aria-label="All pages" className="editorial-top-links">{items.map(({ to, label }) => <Link key={to} to={to} data-active={pathname === to}>{label}</Link>)}<Link to="/refer">Invite</Link></nav>
      <Button variant="ghost" size="icon" className="editorial-menu" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</Button>
    </div></header>
    {open && <nav aria-label="Mobile pages" className="editorial-mobile-menu">{items.map(({ to, label }) => <Link key={to} to={to}>{label}<ArrowUpRight/></Link>)}<Link to="/refer">Invite friends<ArrowUpRight/></Link></nav>}
    <nav aria-label="Quick navigation" className="stone-dock-wrap"><div className="stone-dock"><ul className="grid grid-cols-6">{items.map(({ to, label, Icon }) => <li key={to}><Link to={to} data-status={pathname === to ? 'active' : 'inactive'} className="flex items-center justify-center text-muted-foreground"><Icon/><span>{label}</span></Link></li>)}</ul></div></nav>
  </>;
}
