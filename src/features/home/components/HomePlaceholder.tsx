import { HOME_COPY } from "../copy";

export function HomePlaceholder() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{HOME_COPY.title}</h1>
      <p className="text-lg text-muted-foreground">{HOME_COPY.lead}</p>
      <p className="rounded-full bg-muted px-4 py-1 text-sm font-medium">{HOME_COPY.soon}</p>
    </main>
  );
}
