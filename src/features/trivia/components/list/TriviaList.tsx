import { ImageIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { mediaUrl } from "@/features/media/lib/paths";
import { Badge } from "@/shared/components/ui/badge";

import { TRIVIA_COPY } from "../../copy";
import { triviaBuilderPath } from "../../lib/paths";
import type { TriviaListItem } from "../../types/trivia";

import { TriviaRowActions } from "./TriviaRowActions";

const copy = TRIVIA_COPY.list;
const dateFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" });

/** The admin's trivias: cover, name, status, question count and actions. */
export function TriviaList({ trivias }: { trivias: TriviaListItem[] }) {
  if (trivias.length === 0) {
    return <p className="flex min-h-32 items-center justify-center rounded-xl border border-dashed px-6 text-center text-muted-foreground">{copy.empty}</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {trivias.map((trivia) => (
        <li key={trivia.id} className="relative flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors has-[a:hover]:bg-muted">
          <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
            {trivia.coverPath ? (
              <Image src={mediaUrl(trivia.coverPath)} alt="" fill unoptimized sizes="64px" className="object-cover" />
            ) : (
              <ImageIcon aria-hidden="true" className="size-6" />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <Link
              href={triviaBuilderPath(trivia.id)}
              className="truncate font-semibold after:absolute after:inset-0 hover:underline"
              aria-label={`${copy.edit}: ${trivia.title}`}
            >
              {trivia.title}
            </Link>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <Badge variant={trivia.status === "published" ? "default" : "secondary"}>{TRIVIA_COPY.status[trivia.status]}</Badge>
              <span>{copy.questionCount(trivia.questionCount)}</span>
              <span className="hidden sm:inline">· {copy.updated(dateFormat.format(trivia.updatedAt))}</span>
            </div>
          </div>
          <TriviaRowActions id={trivia.id} title={trivia.title} status={trivia.status} />
        </li>
      ))}
    </ul>
  );
}
