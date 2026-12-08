"use client";

import { useState, type Dispatch } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragCancelEvent,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";

import { PillButton, PillIcon } from "@/shared/components/brand/button/PillButton";
import { Equalizer } from "@/shared/components/brand/decor/Equalizer";
import { RollText } from "@/shared/components/brand/text/RollText";

import { TRIVIA_COPY } from "../../copy";
import { createQuestion, type BuilderAction } from "../../lib/builderReducer";
import type { Settings } from "../../types/customization";
import { MAX_QUESTIONS, type QuestionDraft } from "../../types/trivia";

import { QuestionCard } from "./QuestionCard";

const copy = TRIVIA_COPY.builder.questions;
const newId = () => crypto.randomUUID();

interface QuestionsTabProps {
  questions: QuestionDraft[];
  /** The trivia's defaults, which each question may override. */
  settings: Settings;
  dispatch: Dispatch<BuilderAction>;
}

/** The question list: drag (mouse, touch or keyboard) or use the arrows to reorder; one question open at a time. */
export function QuestionsTab({ questions, settings, dispatch }: QuestionsTabProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Screen-reader announcements in Spanish, by position (ids mean nothing to the admin).
  const position = (id: UniqueIdentifier | undefined) => questions.findIndex((question) => question.id === id) + 1;
  const accessibility = {
    screenReaderInstructions: { draggable: copy.dnd.instructions },
    announcements: {
      onDragStart: ({ active }: DragStartEvent) => copy.dnd.picked(position(active.id)),
      onDragOver: ({ active, over }: DragOverEvent) => (over ? copy.dnd.over(position(active.id), position(over.id)) : undefined),
      onDragEnd: ({ active, over }: DragEndEvent) => copy.dnd.dropped(position(active.id), position(over?.id ?? active.id)),
      onDragCancel: ({ active }: DragCancelEvent) => copy.dnd.cancelled(position(active.id)),
    },
  };

  const move = (from: number, to: number) => dispatch({ type: "moveQuestion", from, to });
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    move(
      questions.findIndex((question) => question.id === active.id),
      questions.findIndex((question) => question.id === over.id)
    );
  };

  const add = () => {
    const question = createQuestion(newId);
    dispatch({ type: "addQuestion", question });
    setOpenId(question.id);
  };

  return (
    <div className="flex flex-col gap-6">
      {questions.length === 0 ? (
        <div className="flex min-h-48 flex-col items-start justify-end gap-5 rounded-xl border border-dashed p-6 sm:p-8">
          <Equalizer bars={5} className="h-8 text-primary" />
          <p className="max-w-md font-display text-2xl font-semibold text-balance">{copy.empty}</p>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} accessibility={accessibility} onDragEnd={onDragEnd}>
          <SortableContext items={questions.map((question) => question.id)} strategy={verticalListSortingStrategy}>
            <ol className="flex flex-col gap-3">
              {questions.map((question, index) => (
                <QuestionCard
                  key={question.id}
                  question={question}
                  index={index}
                  total={questions.length}
                  isOpen={openId === question.id}
                  onToggle={() => setOpenId((current) => (current === question.id ? null : question.id))}
                  onMove={move}
                  settings={settings}
                  dispatch={dispatch}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
      <PillButton type="button" variant="outline" size="lg" className="w-full justify-between" disabled={questions.length >= MAX_QUESTIONS} onClick={add}>
        <RollText>{copy.add}</RollText>
        <PillIcon tone="accent" className="group-hover/roll:rotate-90">
          <Plus />
        </PillIcon>
      </PillButton>
    </div>
  );
}
