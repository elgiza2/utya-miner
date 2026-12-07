import { Link, useLocation } from "@tanstack/react-router";
import { Gamepad2, ListChecks, ShoppingBag, WalletCards, Zap } from "lucide-react";

/**
 * FLINT command bar — the only navigation in the v2 app. One bottom bar:
 * Play, Missions, a big central red MINING button, Store, Vault. The old
 * top bar + 6-icon dock are gone; Collection and Invite live inside
 * Home / Profile, not in the nav.
 */
const items = [
  { to: "/games" as const, label: "Play", Icon: Gamepad2 },
  { to: "/tasks" as const, label: "Missions", Icon: ListChecks },
  { to: "/shop" as const, label: "Store", Icon: ShoppingBag },
  { to: "/wallet" as const, label: "Vault", Icon: WalletCards },
];

export function CommandBar() {
  const { pathname } = useLocation();
  return (
    <nav aria-label="FLINT navigation" className="flint-command-wrap">
      <div className="flint-command">
        <Link to="/games" data-active={pathname === "/games"} className="flint-command-item">
          <Gamepad2 />
          <span>Play</span>
        </Link>
        <Link to="/tasks" data-active={pathname === "/tasks"} className="flint-command-item">
          <ListChecks />
          <span>Missions</span>
        </Link>
        <Link to="/" aria-label="Mine" className="flint-command-mine" data-active={pathname === "/"}>
          <span className="flint-command-mine-disc">
            <Zap />
          </span>
          <span>Mine</span>
        </Link>
        <Link to="/shop" data-active={pathname === "/shop"} className="flint-command-item">
          <ShoppingBag />
          <span>Store</span>
        </Link>
        <Link to="/wallet" data-active={pathname === "/wallet"} className="flint-command-item">
          <WalletCards />
          <span>Vault</span>
        </Link>
      </div>
    </nav>
  );
}
