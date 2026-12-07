import { Link, useLocation } from "@tanstack/react-router";
import { Gamepad2, Gem, ListChecks, ShoppingBag, WalletCards, Menu, X, ArrowUpRight } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { GramMark } from "./GramMark";

const items: { to: "/" | "/tasks" | "/refer" | "/wallet" | "/servers" | "/games" | "/shop"; label: string; icon: ReactNode }[] = [
  { to: "/", label: "Home", icon: <GramMark className="h-5 w-5 [&_path:last-child]:group-data-[status=active]:stroke-primary" /> },
  { to: "/tasks", label: "Tasks", icon: <ListChecks className="h-5 w-5" /> },
  { to: "/games", label: "Games", icon: <Gamepad2 className="h-5 w-5" /> },
  { to: "/shop", label: "Shop", icon: <ShoppingBag className="h-5 w-5" /> },
  { to: "/servers", label: "NFTs", icon: <Gem className="h-5 w-5" /> },
  { to: "/wallet", label: "Wallet", icon: <WalletCards className="h-5 w-5" /> },
];

export function BottomNav() {
  const { pathname } = useLocation();
  const normalized = pathname === "/index" ? "/" : pathname;
  const activeIndex = items.findIndex((item) => item.to === normalized);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <><header className="measured-topbar"><Link to="/" className="measured-brand"><GramMark className="size-7"/><span>UTYA<span>Miner / HPO</span></span></Link><Button asChild variant="outline" className="measured-wallet-link"><Link to="/wallet"><span className="size-1.5 rounded-full bg-success"/>Your wallet<ArrowUpRight/></Link></Button><Button variant="outline" size="icon" className="measured-menu-button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</Button></header>
    {menuOpen && <div className="measured-mobile-menu"><nav aria-label="All pages">{items.map((item) => <Button asChild variant="ghost" key={item.to}><Link to={item.to} onClick={() => setMenuOpen(false)}>{item.label}<ArrowUpRight/></Link></Button>)}<Button asChild variant="ghost"><Link to="/refer" onClick={() => setMenuOpen(false)}>Invite friends<ArrowUpRight/></Link></Button></nav></div>}
    <nav aria-label="Quick navigation" className="stone-dock-wrap">
      <div className="stone-dock relative">
        {activeIndex >= 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-[5px] left-[5px] rounded-full bg-foreground/10 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              width: "calc((100% - 10px) / 6)",
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          />
        )}
        <ul className="relative z-10 grid grid-cols-6">
          {items.map((item, index) => {
            const active = index === activeIndex;
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  data-status={active ? "active" : undefined}
                  className="group flex flex-col items-center gap-1 rounded-full py-2 text-[11px] font-medium text-muted-foreground transition-colors duration-200 hover:text-foreground active:scale-95 data-[status=active]:text-foreground"
                  activeOptions={{ exact: true }}
                >
                  <span className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[status=active]:-translate-y-0.5 group-data-[status=active]:scale-110">
                    {item.icon}
                  </span>
                  <span className="transition-transform duration-200 group-data-[status=active]:font-bold">
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav></>
  );
}
