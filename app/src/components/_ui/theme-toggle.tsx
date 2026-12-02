"use client";

import { useMounted } from "@/lib/use-mounted";
import { useTheme } from "next-themes";

import Button from "./button";
import { SunIcon, MoonIcon } from "./icons";
import { useLanguage } from "@/components/i18n-provider";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useLanguage();
  const mounted = useMounted();

  if (!mounted) {
    return (
      <Button
        variant="secondary"
        size="icon"
        className={className}
        aria-label="Toggle theme"
      >
        <span className="size-4 block" />
      </Button>
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <Button
      variant="secondary"
      size="icon"
      className={className}
      aria-label={isDark ? t("common.switchLight") : t("common.switchDark")}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      title={isDark ? t("common.switchLight") : t("common.switchDark")}
    >
      {isDark ? (
        <SunIcon className="size-4 text-warning transition-transform hover:rotate-45" />
      ) : (
        <MoonIcon className="size-4 text-primary transition-transform hover:-rotate-12" />
      )}
    </Button>
  );
}
