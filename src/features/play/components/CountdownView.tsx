import { PLAY_COPY } from "../copy";

/** The "Prepárate" 3-2-1 before a question. The number pops with CSS, which reduced motion turns off. */
export function CountdownView({ secondsLeft, number, total }: { secondsLeft: number; number: number; total: number }) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center" aria-live="assertive">
      <p className="text-sm font-medium tracking-widest text-(--t-text-muted) uppercase">{PLAY_COPY.question.of(number, total)}</p>
      <p className="font-(family-name:--t-font-heading) text-2xl font-bold">{PLAY_COPY.countdown.label}</p>
      <p key={secondsLeft} className="font-(family-name:--t-font-heading) text-display font-bold text-(--t-accent) tabular-nums motion-safe:animate-count-pop">
        {Math.max(1, secondsLeft)}
      </p>
    </section>
  );
}
