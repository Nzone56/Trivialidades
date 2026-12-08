"use client";

import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";

import { cn } from "@/shared/lib/utils";

import { MEDIA_COPY } from "../copy";
import { formatClipTime, type ClipRange } from "../lib/audioClip";

const copy = MEDIA_COPY.clip;

interface ClipWaveformProps {
  peaks: number[];
  duration: number;
  range: ClipRange;
  onStartChange: (start: number) => void;
}

/**
 * The song's waveform with the selected window on top. Drag the window (mouse or touch), tap elsewhere to move it
 * there, or focus it and use the arrow keys (±1 s, Shift ±5 s, Home/End).
 */
export function ClipWaveform({ peaks, duration, range, onStartChange }: ClipWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerX: number; start: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const { width, height } = canvas;
    context.clearRect(0, 0, width, height);
    context.fillStyle = getComputedStyle(canvas).color;
    const bar = width / Math.max(1, peaks.length);
    peaks.forEach((peak, index) => {
      const barHeight = Math.max(1, peak * height);
      context.fillRect(index * bar, (height - barHeight) / 2, Math.max(1, bar - 1), barHeight);
    });
  }, [peaks]);

  const secondsPerPixel = () => duration / (trackRef.current?.getBoundingClientRect().width || 1);

  const onTrackPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget && event.target !== canvasRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    onStartChange((event.clientX - rect.left) * secondsPerPixel() - range.length / 2);
  };

  const onWindowPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { pointerX: event.clientX, start: range.start };
  };
  const onWindowPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag) onStartChange(drag.start + (event.clientX - drag.pointerX) * secondsPerPixel());
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 5 : 1;
    const moves: Record<string, number> = {
      ArrowLeft: range.start - step,
      ArrowDown: range.start - step,
      ArrowRight: range.start + step,
      ArrowUp: range.start + step,
      Home: 0,
      End: duration,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onStartChange(next);
  };

  const left = (range.start / duration) * 100;
  const width = (range.length / duration) * 100;

  return (
    <div
      ref={trackRef}
      className="relative h-28 w-full cursor-pointer touch-none overflow-hidden rounded-md bg-card text-muted-foreground ring-1 ring-border select-none"
      onPointerDown={onTrackPointerDown}
    >
      <canvas ref={canvasRef} width={800} height={96} className="size-full" role="img" aria-label={copy.waveform} />
      <div
        role="slider"
        tabIndex={0}
        aria-label={copy.window}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, Math.round((duration - range.length) * 10) / 10)}
        aria-valuenow={range.start}
        aria-valuetext={copy.windowValue(formatClipTime(range.start), formatClipTime(range.start + range.length))}
        className={cn(
          "absolute inset-y-0 cursor-grab rounded-sm border-2 border-primary bg-primary/20 outline-none transition-colors duration-300 ease-spring active:cursor-grabbing",
          "hover:bg-primary/30 focus-visible:ring-3 focus-visible:ring-ring/50"
        )}
        style={{ left: `${left}%`, width: `${width}%` }}
        onPointerDown={onWindowPointerDown}
        onPointerMove={onWindowPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
