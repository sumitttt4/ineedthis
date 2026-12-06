"use client";

import dynamic from "next/dynamic";
import GlobalDropzone from "@/components/dropzone/global-dropzone";
import type { ToolDefinition } from "@/components/tools/tools-registry";
import { useLanguage } from "@/components/i18n-provider";

const HeroShader = dynamic(() => import("./hero-shader"), {
  ssr: false,
  loading: () => null,
});

export interface HeroProps {
  toolCount: number;
  onSelectToolWithFile: (tool: ToolDefinition, file: File) => void;
}

export default function Hero({ toolCount, onSelectToolWithFile }: HeroProps) {
  const { t } = useLanguage();

  return (
    <section
      aria-labelledby="hero-title"
      className="hero-stage relative isolate overflow-hidden rounded-3xl border border-border"
    >
      {/* CSS fallback paints instantly; the shader fades in over it once WebGL is ready. */}
      <div className="hero-fallback absolute inset-0" aria-hidden="true" />
      <div className="hero-shader absolute inset-0">
        <HeroShader />
      </div>
      <div className="hero-scrim absolute inset-0" aria-hidden="true" />

      <div className="relative grid gap-8 px-5 py-10 sm:px-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-center lg:gap-12 lg:px-12 lg:py-16">
        <div className="flex flex-col gap-5">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-background/70 px-3 py-1 text-[12px] font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            <span className="tabular-nums">{t("hero.badge", { count: toolCount })}</span>
          </span>

          <h1
            id="hero-title"
            className="text-balance text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-foreground sm:text-[46px] 2xl:text-[56px]"
          >
            {t("hero.titleLine1")}
            <span className="block text-muted-foreground">{t("hero.titleLine2")}</span>
          </h1>

          <p className="max-w-[34rem] text-pretty text-[15px] leading-relaxed text-muted-foreground sm:text-[16px]">
            {t("hero.subtitle")}
          </p>
        </div>

        <GlobalDropzone onSelectToolWithFile={onSelectToolWithFile} />
      </div>
    </section>
  );
}
