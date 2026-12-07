"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Play } from "lucide-react";

import { introEntrance, transitionScreens } from "@/features/play/animations/screens";
import { PillButton } from "@/shared/components/brand/button/PillButton";
import { RollText } from "@/shared/components/brand/text/RollText";
import { SplitText, useGSAP } from "@/shared/lib/gsap";
import { prefersReducedMotion } from "@/shared/lib/motion";
import { cn } from "@/shared/lib/utils";

import { TRIVIA_COPY } from "../../../copy";
import { backgroundVars, themeToCssVars } from "../../../lib/themeToCssVars";
import type { Intro, Settings, Theme } from "../../../types/customization";
import { ChoiceGroup } from "../customize/fields";

import { IntroScreen, QuestionScreen, ResultsScreen } from "./PreviewScreens";

const copy = TRIVIA_COPY.builder.preview;
const SCREENS = ["intro", "question", "results"] as const;
export type PreviewScreen = (typeof SCREENS)[number];

interface PreviewFrameProps {
  theme: Theme;
  intro: Intro;
  settings: Settings;
  /** The screen to show first (the tab being edited decides). */
  initialScreen?: PreviewScreen;
  className?: string;
}

/**
 * A static, live preview of the player: the theme applied as CSS variables on one container, so every edit shows at
 * once. Not a game: one sample question, a results screen and the intro. "Probar transición" plays the trivia's
 * transition between two sample questions.
 */
export function PreviewFrame({ theme, intro, settings, initialScreen = "question", className }: PreviewFrameProps) {
  const [screen, setScreen] = useState<PreviewScreen>(initialScreen);
  const [front, setFront] = useState<0 | 1>(0);
  // Each "Probar transición" bumps this; the effect below runs once the question screen is on stage.
  const [transitionRuns, setTransitionRuns] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const vars = themeToCssVars(theme) as CSSProperties;
  const introVars = backgroundVars(intro.background, theme.colors.background) as CSSProperties;

  // The intro's entrance replays whenever its look changes.
  useGSAP(
    () => {
      if (screen !== "intro" || !stage.current) return;
      const items = Array.from(stage.current.querySelectorAll("[data-intro-item]"));
      const title = stage.current.querySelector("[data-intro-title]");
      const reducedMotion = prefersReducedMotion();
      const split = intro.entrance === "letters" && title && !reducedMotion ? SplitText.create(title, { type: "chars", mask: "chars" }) : null;
      introEntrance(items, intro.entrance, { reducedMotion, chars: split?.chars ?? [] });
    },
    { scope: stage, dependencies: [screen, intro.entrance, intro.title, intro.subtitle, intro.images.length], revertOnUpdate: true }
  );

  // GSAP owns both layers while a transition runs; afterwards the hidden one gets its class back.
  useGSAP(
    () => {
      if (transitionRuns === 0) return;
      const layers = stage.current?.querySelectorAll<HTMLElement>("[data-question-layer]");
      const outgoing = layers?.[front] ?? null;
      const incoming = layers?.[front === 0 ? 1 : 0];
      if (!incoming) return;
      setIsAnimating(true);
      transitionScreens(outgoing, incoming, { kind: settings.transition, speed: settings.transitionSpeed, reducedMotion: prefersReducedMotion() }).eventCallback(
        "onComplete",
        () => {
          setFront(front === 0 ? 1 : 0);
          setIsAnimating(false);
        }
      );
    },
    { scope: stage, dependencies: [transitionRuns] }
  );
  const playTransition = () => {
    setScreen("question");
    setTransitionRuns((runs) => runs + 1);
  };

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ChoiceGroup legend={copy.screen} hideLegend options={SCREENS.map((value) => ({ value, label: copy.screens[value] }))} value={screen} onChange={setScreen} />
        <PillButton type="button" variant="paper" size="sm" onClick={playTransition}>
          <Play aria-hidden="true" />
          <RollText>{copy.playTransition}</RollText>
        </PillButton>
      </div>

      <div
        ref={stage}
        role="img"
        aria-label={`${copy.title}: ${copy.screens[screen]}`}
        style={vars}
        className="relative aspect-4/3 w-full overflow-hidden rounded-xl bg-(--t-bg-color) bg-(image:--t-bg-image) bg-(size:--t-bg-size) font-(family-name:--t-font-body) text-(--t-text) ring-1 ring-border lg:aspect-3/4"
      >
        {theme.background.kind === "pattern" && theme.background.animated && (
          <span aria-hidden="true" className="absolute inset-0 bg-(image:--t-bg-image) bg-(size:--t-bg-size) motion-safe:animate-bg-pan" />
        )}
        {screen === "intro" && <IntroScreen intro={intro} style={introVars} />}
        {screen === "question" && (
          <div className="absolute inset-0" style={{ perspective: 1200 }}>
            {([0, 1] as const).map((layer) => (
              <QuestionScreen
                key={layer}
                data-question-layer=""
                theme={theme}
                settings={settings}
                number={layer + 2}
                className={cn(layer !== front && !isAnimating && "invisible opacity-0")}
              />
            ))}
          </div>
        )}
        {screen === "results" && <ResultsScreen settings={settings} />}
      </div>
    </div>
  );
}
