"use client";

import Link from "next/link";
import type { ToolDefinition } from "./tools-registry";
import { toolSlug } from "@/lib/tool-pages";
import { toolTexture, toolVariant } from "@/lib/category-style";
import { ChevronRightIcon } from "@/components/_ui/icons";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/i18n-provider";
import { useToolPrefs } from "@/lib/tool-prefs";

export interface ToolCardProps {
  tool: ToolDefinition;
  className?: string;
}

export default function ToolCard({ tool, className }: ToolCardProps) {
  const Icon = tool.icon;
  const { t, toolText } = useLanguage();
  const { isFavorite, toggleFavorite } = useToolPrefs();
  const text = toolText(tool);
  const fav = isFavorite(tool.id);

  return (
    <Link
      href={`/${toolSlug(tool.id)}`}
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-card border border-card-border p-4 sm:p-5 shadow-card transition-[box-shadow,border-color,transform] duration-200 ease-power2-out hover:shadow-card-hover hover:border-border cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary/60 active:scale-[0.99]",
        className
      )}
    >
      <span aria-hidden="true" className="shader-wash" style={{ backgroundImage: `url(${toolTexture(tool.id)})`, ...toolVariant(tool.id).wash }} />
      <div className="relative">
        <div className="mb-3.5 flex items-center justify-between">
          <div className="shader-chip flex size-9 items-center justify-center rounded-xl" style={{ backgroundImage: `url(${toolTexture(tool.id)})`, ...toolVariant(tool.id).chip }}>
            <Icon className="size-4.5" aria-hidden="true" />
          </div>
          <button
            type="button"
            aria-label={fav ? `Remove ${text.name} from favorites` : `Pin ${text.name} to favorites`}
            aria-pressed={fav}
            title={fav ? "Pinned to favorites" : "Pin to favorites"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleFavorite(tool.id);
            }}
            className={`flex size-7 items-center justify-center rounded-lg transition-all ${
              fav
                ? "text-amber-500 opacity-100 hover:bg-secondary"
                : "text-muted-foreground/60 opacity-0 hover:bg-secondary hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
            }`}
          >
            <Star className={`size-3.5 ${fav ? "fill-current" : ""}`} />
          </button>
        </div>

        <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-foreground group-hover:text-primary transition-colors">
          {text.name}
        </h3>
        <p className="text-muted-foreground mt-1.5 text-[13px] leading-snug line-clamp-2">
          {text.description}
        </p>
      </div>

      <div className="border-border/60 relative mt-4 flex items-center justify-between border-t pt-3">
        <div className="flex flex-wrap gap-1">
          {tool.formats.slice(0, 3).map((fmt) => (
            <span
              key={fmt}
              className="bg-secondary text-muted-foreground rounded px-1.5 py-0.5 text-[10px] uppercase font-semibold"
            >
              {fmt}
            </span>
          ))}
          {tool.formats.length > 3 && (
            <span className="text-muted-foreground text-[10px] self-center">
              +{tool.formats.length - 3}
            </span>
          )}
        </div>

        <div className="text-muted-foreground group-hover:text-primary [@media(hover:hover)]:group-hover:translate-x-0.5 flex items-center gap-0.5 text-[12px] font-medium transition-[color,transform] duration-150">
          <span>{t("common.run")}</span>
          <ChevronRightIcon className="size-3.5 rtl:rotate-180" />
        </div>
      </div>
    </Link>
  );
}
