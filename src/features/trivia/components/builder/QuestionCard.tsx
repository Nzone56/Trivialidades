"use client";

import type { Dispatch } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronUp, CircleAlert, GripVertical, Trash2 } from "lucide-react";

import { PillButton } from "@/shared/components/brand/button/PillButton";
import { cn } from "@/shared/lib/utils";

import { TRIVIA_COPY } from "../../copy";
import type { BuilderAction } from "../../lib/builderReducer";
import { questionProblems } from "../../lib/publishProblems";
import type { Settings } from "../../types/customization";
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
  settings: Settings;
  dispatch: Dispatch<BuilderAction>;
}

/** One question in the list: a summary row with reorder controls, and the editor when open. */
export function QuestionCard({ question, index, total, isOpen, onToggle, onMove, settings, dispatch }: QuestionCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: question.id });
  const number = index + 1;
  const isIncomplete = questionProblems(question).length > 0;
  const editorId = `question-editor-${question.id}`;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "rounded-xl bg-card shadow-highlight ring-1 ring-border transition-[box-shadow] duration-500 ease-spring",
        isOpen && "ring-primary/40",
        isDragging && "relative z-10 shadow-2xl ring-primary"
      )}
    >
      <div className="flex items-center gap-1 p-2">
        <PillButton
          ref={setActivatorNodeRef}
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
          aria-label={copy.drag(number)}
          {...attributes}
          {...listeners}
        >
          <GripVertical aria-hidden="true" />
        </PillButton>
        <button
          type="button"
          className="group/toggle flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg px-2 text-left transition-colors duration-300 ease-spring hover:bg-muted"
          aria-expanded={isOpen}
          aria-controls={editorId}
          aria-label={isOpen ? copy.collapse(number) : copy.expand(number)}
          onClick={onToggle}
        >
          <span className="w-8 shrink-0 font-display text-2xl font-extrabold text-primary tabular-nums sm:w-10 sm:text-3xl">{number}</span>
          <span className={cn("min-w-0 flex-1 truncate font-medium sm:text-lg", !question.prompt.trim() && "font-normal text-muted-foreground italic")}>
            {question.prompt.trim() || copy.noPrompt}
          </span>
          {isIncomplete && (
            <span className="flex shrink-0 items-center gap-1 text-xs text-warning">
              <CircleAlert aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">{copy.needsWork}</span>
              <span className="sr-only sm:hidden">{copy.needsWork}</span>
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={cn("hidden size-5 shrink-0 text-muted-foreground transition-transform duration-500 ease-spring sm:block", isOpen && "rotate-180")}
          />
        </button>
        <div className="flex shrink-0">
          <PillButton type="button" variant="ghost" size="icon" aria-label={copy.moveUp(number)} disabled={index === 0} onClick={() => onMove(index, index - 1)}>
            <ChevronUp aria-hidden="true" />
          </PillButton>
          <PillButton
            type="button"
            variant="ghost"
            size="icon"
            aria-label={copy.moveDown(number)}
            disabled={index === total - 1}
            onClick={() => onMove(index, index + 1)}
          >
            <ChevronDown aria-hidden="true" />
          </PillButton>
        </div>
        <PillButton
          type="button"
          variant="danger-ghost"
          size="icon"
          className="shrink-0"
          aria-label={copy.remove(number)}
          onClick={() => dispatch({ type: "removeQuestion", questionId: question.id })}
        >
          <Trash2 aria-hidden="true" />
        </PillButton>
      </div>
      {isOpen && (
        <div id={editorId} className="border-t p-4 sm:p-6">
          <QuestionEditor question={question} number={number} settings={settings} dispatch={dispatch} />
        </div>
      )}
    </li>
  );
}
