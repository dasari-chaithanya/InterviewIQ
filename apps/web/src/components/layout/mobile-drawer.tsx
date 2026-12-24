"use client";

import React from "react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { LogOutButton, NavLinks } from "./nav-links";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";

export function MobileDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left">
        <VisuallyHidden>
          <SheetTitle>Mobile Navigation Menu</SheetTitle>
          <SheetDescription>Navigation links for mobile devices</SheetDescription>
        </VisuallyHidden>
        <div className="flex h-full flex-col justify-between gap-6 overflow-y-auto p-4 pt-12">
          <NavLinks onNavigate={() => onOpenChange(false)} />
          <LogOutButton />
        </div>
      </SheetContent>
    </Sheet>
  );
}
