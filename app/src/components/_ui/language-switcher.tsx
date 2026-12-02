"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Globe } from "lucide-react";
import { LANGUAGES } from "@/lib/i18n/types";
import { useLanguage } from "@/components/i18n-provider";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, meta, setLocale, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className ?? ""}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t("common.language")}: ${meta.nativeName}`}
        title={`${t("common.language")}: ${meta.nativeName}`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-secondary/80 px-2.5 text-[12px] font-medium text-foreground transition-colors hover:bg-secondary cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <Globe className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
        <span className="tabular-nums">{meta.short}</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t("common.language")}
          className="absolute right-0 rtl:right-auto rtl:left-0 top-full z-50 mt-1.5 w-56 max-h-80 overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-lg"
        >
          {LANGUAGES.map((lang) => {
            const active = lang.code === locale;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setLocale(lang.code);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-start text-[13px] transition-colors cursor-pointer ${
                  active
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-foreground hover:bg-secondary"
                }`}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{lang.nativeName}</span>
                  {lang.englishName !== lang.nativeName && (
                    <span className="text-[11px] text-muted-foreground font-normal">
                      {lang.englishName}
                    </span>
                  )}
                </span>
                {active && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
