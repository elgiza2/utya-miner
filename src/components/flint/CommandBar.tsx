import { Link, useLocation } from "@tanstack/react-router";
import { Dices, Landmark, Pickaxe, ScrollText, Store } from "lucide-react";

/**
 * FLINT command bar — the only navigation in the v3 app. One bottom bar:
 * Luck, Missions, a big central red MINING button, Store, Vault. The old
 * top bar + 6-icon dock are gone; Collection and Invite live inside
 * Home / Profile, not in the nav.
 */
const items = [
  { to: "/games" as const, label: "Luck", Icon: Dices },
  { to: "/tasks" as const, label: "Missions", Icon: ScrollText },
  { to: "/shop" as const, label: "Store", Icon: Store },
  { to: "/wallet" as const, label: "Vault", Icon: Landmark },
];

export function CommandBar() {
  const { pathname } = useLocation();
  return (
    <nav aria-label="FLINT navigation" className="flint-command-wrap">
      <div className="flint-command">
        <Link to="/games" data-active={pathname === "/games"} className="flint-command-item">
          <Dices />
          <span>Luck</span>
        </Link>
        <Link to="/tasks" data-active={pathname === "/tasks"} className="flint-command-item">
          <ScrollText />
          <span>Missions</span>
        </Link>
        <Link to="/" aria-label="Mine" className="flint-command-mine" data-active={pathname === "/"}>
          <span className="flint-command-mine-disc">
            <Pickaxe />
          </span>
          <span>Mine</span>
        </Link>
        <Link to="/shop" data-active={pathname === "/shop"} className="flint-command-item">
          <Store />
          <span>Store</span>
        </Link>
        <Link to="/wallet" data-active={pathname === "/wallet"} className="flint-command-item">
          <Landmark />
          <span>Vault</span>
        </Link>
      </div>
    </nav>
  );
}
