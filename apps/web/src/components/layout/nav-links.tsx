"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { navigationData } from "@/constants/navigation";
import { useAuth } from "@/providers/AuthProvider";
import { cn } from "@/lib/utils";

const hrefs = navigationData.flatMap((group) => group.items.map((item) => item.href));

/** The most specific link that contains the current page, so only one is highlighted. */
function activeHref(pathname: string) {
  return hrefs
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

interface NavLinksProps {
  isCollapsed?: boolean;
  onNavigate?: () => void;
}

export function NavLinks({ isCollapsed = false, onNavigate }: NavLinksProps) {
  const active = activeHref(usePathname());

  return (
    <nav className="flex flex-col gap-6">
      {navigationData.map((group) => (
        <div key={group.title} className="flex flex-col gap-1">
          {!isCollapsed && (
            <span className="px-2 text-xs font-medium text-muted-foreground tracking-wider uppercase mb-1">
              {group.title}
            </span>
          )}
          {group.items.map((item) => {
            const isActive = item.href === active;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                title={isCollapsed ? item.title : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  isActive ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold" : "text-sidebar-foreground",
                  isCollapsed && "justify-center"
                )}
              >
                <item.icon className={cn("size-5 shrink-0", isActive && "text-primary")} />
                {!isCollapsed && <span>{item.title}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function LogOutButton({ isCollapsed = false }: { isCollapsed?: boolean }) {
  const { logout } = useAuth();

  return (
    <button
      onClick={logout}
      aria-label="Log out"
      className={cn(
        "flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 w-full text-left",
        isCollapsed && "justify-center"
      )}
    >
      <LogOut className="size-5 shrink-0" />
      {!isCollapsed && <span>Log out</span>}
    </button>
  );
}
