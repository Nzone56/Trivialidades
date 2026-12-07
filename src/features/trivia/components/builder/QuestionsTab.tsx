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

import { Button } from "@/shared/components/ui/button";

import { TRIVIA_COPY } from "../../copy";
import { createQuestion, type BuilderAction } from "../../lib/builderReducer";
import { MAX_QUESTIONS, type QuestionDraft } from "../../types/trivia";

import { QuestionCard } from "./QuestionCard";

const copy = TRIVIA_COPY.builder.questions;
const newId = () => crypto.randomUUID();

interface QuestionsTabProps {
  questions: QuestionDraft[];
  dispatch: Dispatch<BuilderAction>;
}

/** The question list: drag (mouse, touch or keyboard) or use the arrows to reorder; one question open at a time. */
export function QuestionsTab({ questions, dispatch }: QuestionsTabProps) {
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
    <div className="flex flex-col gap-4">
      {questions.length === 0 ? (
        <p className="flex min-h-32 items-center justify-center rounded-xl border border-dashed px-6 text-center text-muted-foreground">{copy.empty}</p>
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
                  dispatch={dispatch}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
      <Button type="button" variant="outline" className="h-11 w-full" disabled={questions.length >= MAX_QUESTIONS} onClick={add}>
        <Plus aria-hidden="true" />
        {copy.add}
      </Button>
    </div>
  );
}
