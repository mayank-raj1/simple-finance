"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface TransactionsSearchInputProps {
  className?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  showClearButton?: boolean;
  value: string;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

export function TransactionsSearchInput({
  className,
  onChange,
  placeholder = "Search…",
  showClearButton = false,
  value,
}: TransactionsSearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Avoid stealing "/" when the user is already typing into another field.
      if (
        event.key !== "/" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTypingTarget(document.activeElement)
      ) {
        return;
      }

      event.preventDefault();
      inputRef.current?.focus();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className={cn("relative min-w-0 flex-1", className)}>
      <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        placeholder={placeholder}
        onBlur={() => setIsFocused(false)}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setIsFocused(true)}
        className={cn(
          "h-9 w-full rounded-full border bg-transparent pl-9 pr-12 text-sm text-white placeholder:text-slate-600 transition-all focus:outline-none sm:min-w-[18rem] lg:min-w-[24rem] lg:max-w-xl xl:max-w-2xl",
          isFocused
            ? "border-white/[0.12] shadow-[0_0_0_1px_rgba(255,255,255,0.06)]"
            : "border-white/[0.06]"
        )}
      />
      {showClearButton && value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-500 transition-colors hover:text-white"
        >
          <X className="h-3 w-3" />
        </button>
      ) : !isFocused && (
        <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
          /
        </kbd>
      )}
    </div>
  );
}
