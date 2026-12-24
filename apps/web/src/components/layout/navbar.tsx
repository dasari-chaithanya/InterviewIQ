"use client";

import * as React from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MobileDrawer } from "./mobile-drawer";
import { ThemeSwitcher } from "./theme-switcher";
import { AvatarMenu } from "./avatar-menu";

export function Navbar() {
  const [isMobileOpen, setIsMobileOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:px-6">
      <div className="flex items-center gap-4">
        {/* Mobile Menu Trigger */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setIsMobileOpen(true)}
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </Button>
        
        {/* Mobile Drawer Component */}
        <MobileDrawer open={isMobileOpen} onOpenChange={setIsMobileOpen} />
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <ThemeSwitcher />
        <AvatarMenu />
      </div>
    </header>
  );
}
