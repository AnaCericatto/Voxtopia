import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import type { Need } from '@/lib/build/materials';
import { isLastPosition, stepAtPosition } from '@/lib/build/viewer';
import type { ViewerPosition } from '@/lib/build/viewer';
import { keepSelectedInView } from '@/lib/scroll';
import type { BuildStep } from '@/types';

import { MaterialsList } from './materials-list';

type ViewerPanelProps = {
    steps: BuildStep[];
    /** How many blocks each step adds, in step order. */
    stepBlockCounts: number[];
    blockCount: number;
    position: ViewerPosition;
    playing: boolean;
    onGoTo: (position: ViewerPosition) => void;
    onPrevious: () => void;
    onNext: () => void;
    onTogglePlay: () => void;
    /** What the current step adds (empty on the finished build). */
    stepNeeds: Need[];
    /** The whole build. */
    materials: Need[];
};

/**
 * The side of the viewer: the controls, the title and instructions of the current step,
 * what the step needs, the list of steps and the materials of the whole build. The
 * instructions are written by the owner, so they are shown as plain text, never as HTML.
 */
export function ViewerPanel({
    steps,
    stepBlockCounts,
    blockCount,
    position,
    playing,
    onGoTo,
    onPrevious,
    onNext,
    onTogglePlay,
    stepNeeds,
    materials,
}: ViewerPanelProps) {
    const stepIndex = stepAtPosition(position);
    const step = stepIndex === null ? undefined : steps[stepIndex];

    // Play and the arrow keys change the step without a click, so the list follows.
    const list = useRef<HTMLOListElement>(null);
    useEffect(() => {
        keepSelectedInView(list.current);
    }, [position]);

    return (
        <div className="flex flex-col">
            <div className="sticky top-0 z-10 flex items-center gap-2 border-b-2 border-foreground bg-card p-3">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onPrevious}
                    disabled={position === 0}
                    aria-label="Previous step"
                    title="Previous (←)"
                >
                    <ChevronLeft />
                </Button>
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onTogglePlay}
                    aria-label={playing ? 'Pause' : 'Play'}
                    title={playing ? 'Pause' : 'Play the steps one by one'}
                >
                    {playing ? <Pause /> : <Play />}
                </Button>
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onNext}
                    disabled={isLastPosition(position, steps.length)}
                    aria-label="Next step"
                    title="Next (→)"
                >
                    <ChevronRight />
                </Button>

                <span
                    role="status"
                    className="ml-auto text-sm font-semibold tabular-nums"
                >
                    {stepIndex === null
                        ? 'All'
                        : `Step ${stepIndex + 1} of ${steps.length}`}
                </span>
            </div>

            <div className="flex flex-col gap-5 p-3">
                <section>
                    <h2 className="text-lg font-bold break-words">
                        {step === undefined ? 'Finished build' : step.title}
                    </h2>

                    {step === undefined ? (
                        <p className="text-sm text-muted-foreground">
                            {steps.length}{' '}
                            {steps.length === 1 ? 'step' : 'steps'} ·{' '}
                            {blockCount.toLocaleString('en-US')}{' '}
                            {blockCount === 1 ? 'block' : 'blocks'}. Press Next
                            to build it step by step.
                        </p>
                    ) : step.note === null || step.note.trim() === '' ? (
                        <p className="text-sm text-muted-foreground">
                            No instructions for this step.
                        </p>
                    ) : (
                        <p className="text-sm break-words whitespace-pre-wrap">
                            {step.note}
                        </p>
                    )}
                </section>

                {step !== undefined && (
                    <MaterialsList title="This step needs" items={stepNeeds} />
                )}

                <section>
                    <h3 className="mb-2 text-xs font-bold tracking-wide uppercase">
                        Steps
                    </h3>
                    <ol
                        ref={list}
                        className="relative flex max-h-56 flex-col gap-1 overflow-y-auto p-1.5"
                    >
                        <li>
                            <StepButton
                                active={position === 0}
                                onClick={() => onGoTo(0)}
                                label="All"
                                title="Finished build"
                            />
                        </li>
                        {steps.map((item, index) => (
                            <li key={index}>
                                <StepButton
                                    active={position === index + 1}
                                    onClick={() => onGoTo(index + 1)}
                                    label={String(index + 1)}
                                    title={item.title}
                                    count={stepBlockCounts[index]}
                                />
                            </li>
                        ))}
                    </ol>
                </section>

                <MaterialsList title="Whole build" items={materials} />
            </div>
        </div>
    );
}

type StepButtonProps = {
    active: boolean;
    onClick: () => void;
    label: string;
    title: string;
    count?: number;
};

function StepButton({ active, onClick, label, title, count }: StepButtonProps) {
    return (
        <Button
            variant="ghost"
            size="sm"
            aria-pressed={active}
            className="w-full justify-start aria-pressed:border-foreground"
            onClick={onClick}
        >
            <span className="w-8 shrink-0 text-left font-bold">{label}</span>
            <span className="min-w-0 flex-1 truncate text-left">{title}</span>
            {count !== undefined && (
                <span className="shrink-0 text-xs font-normal text-muted-foreground">
                    {count}
                </span>
            )}
        </Button>
    );
}
