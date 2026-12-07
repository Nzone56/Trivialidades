"use client";

import type { Dispatch } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronUp, CircleAlert, GripVertical, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

import { TRIVIA_COPY } from "../../copy";
import type { BuilderAction } from "../../lib/builderReducer";
import { questionProblems } from "../../lib/publishProblems";
import type { QuestionDraft } from "../../types/trivia";

import { QuestionEditor } from "./QuestionEditor";

const copy = TRIVIA_COPY.builder.questions;

interface QuestionCardProps {
  question: QuestionDraft;
  index: number;
  total: number;
  isOpen: boolean;
  onToggle: () => void;
  onMove: (from: number, to: number) => void;
  dispatch: Dispatch<BuilderAction>;
}

/** One question in the list: a summary row with reorder controls, and the editor when open. */
export function QuestionCard({ question, index, total, isOpen, onToggle, onMove, dispatch }: QuestionCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: question.id });
  const number = index + 1;
  const isIncomplete = questionProblems(question).length > 0;
  const editorId = `question-editor-${question.id}`;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("rounded-xl border bg-card", isDragging && "relative z-10 shadow-lg")}
    >
      <div className="flex items-center gap-1 p-2">
        <Button
          ref={setActivatorNodeRef}
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 shrink-0 cursor-grab touch-none active:cursor-grabbing"
          aria-label={copy.drag(number)}
          {...attributes}
          {...listeners}
        >
          <GripVertical aria-hidden="true" />
        </Button>
        <button
          type="button"
          className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-2 text-left transition-colors hover:bg-muted"
          aria-expanded={isOpen}
          aria-controls={editorId}
          aria-label={isOpen ? copy.collapse(number) : copy.expand(number)}
          onClick={onToggle}
        >
          <span className="shrink-0 text-sm font-medium text-muted-foreground tabular-nums">{number}.</span>
          <span className={cn("min-w-0 flex-1 truncate", !question.prompt.trim() && "text-muted-foreground italic")}>{question.prompt.trim() || copy.noPrompt}</span>
          {isIncomplete && (
            <span className="flex shrink-0 items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
              <CircleAlert aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">{copy.needsWork}</span>
              <span className="sr-only sm:hidden">{copy.needsWork}</span>
            </span>
          )}
          <Pencil aria-hidden="true" className="hidden size-4 shrink-0 text-muted-foreground sm:block" />
        </button>
        <div className="flex shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={copy.moveUp(number)}
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
          >
            <ChevronUp aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={copy.moveDown(number)}
            disabled={index === total - 1}
            onClick={() => onMove(index, index + 1)}
          >
            <ChevronDown aria-hidden="true" />
          </Button>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 shrink-0 text-destructive hover:bg-muted hover:text-destructive"
          aria-label={copy.remove(number)}
          onClick={() => dispatch({ type: "removeQuestion", questionId: question.id })}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      {isOpen && (
        <div id={editorId} className="border-t p-4">
          <QuestionEditor question={question} number={number} dispatch={dispatch} />
        </div>
      )}
    </li>
  );
}
