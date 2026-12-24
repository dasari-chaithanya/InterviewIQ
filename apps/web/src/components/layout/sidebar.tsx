"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BrainCircuit, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { LogOutButton, NavLinks } from "./nav-links";

export function Sidebar() {
  const [isCollapsed, setIsCollapsed] = React.useState(false);

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-300",
        isCollapsed ? "w-[72px]" : "w-[272px]"
      )}
    >
      {/* Logo Section */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-sidebar-border">
        <Link href="/dashboard" className="flex items-center gap-2 overflow-hidden">
          <BrainCircuit className="size-6 text-primary shrink-0" />
          {!isCollapsed && (
            <span className="font-semibold text-lg whitespace-nowrap">InterviewIQ</span>
          )}
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 text-muted-foreground hover:text-foreground"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </Button>
      </div>

      {/* Navigation Links */}
      <ScrollArea className="flex-1 px-3 py-4">
        <NavLinks isCollapsed={isCollapsed} />
      </ScrollArea>

      {/* Bottom Section */}
      <div className="p-3 border-t border-sidebar-border flex flex-col gap-1">
        <LogOutButton isCollapsed={isCollapsed} />
      </div>
    </aside>
  );
}
