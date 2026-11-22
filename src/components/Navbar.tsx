"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NavbarProps {
  showNewCaseButton?: boolean;
}

export function Navbar({ showNewCaseButton = false }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-neutral-100 bg-white/85 backdrop-blur-md dark:border-neutral-900 dark:bg-neutral-950/85">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5 sm:px-6">
        <Link href="/" className="group flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-900 text-[11px] text-white dark:bg-neutral-100 dark:text-neutral-900">
            ⚖
          </div>
          <span className="text-base font-semibold tracking-tight lowercase">
            judge
          </span>
        </Link>

        {showNewCaseButton && (
          <Link href="/">
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 rounded-full border-neutral-200 px-3.5 text-xs font-medium dark:border-neutral-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New case</span>
            </Button>
          </Link>
        )}
      </div>
    </header>
  );
}
