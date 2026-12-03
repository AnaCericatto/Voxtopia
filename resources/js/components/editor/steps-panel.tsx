import { Plus } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useStore } from 'zustand';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { countByStep } from '@/lib/build/steps';
import type { EditorStore } from '@/lib/build/store';
import type { BuildLimits } from '@/types';
import { DeleteStepDialog } from './delete-step-dialog';

type StepsPanelProps = {
    store: EditorStore;
    limits: Pick<BuildLimits, 'steps' | 'step_title' | 'step_note'>;
};

const stepName = (index: number) => `Step ${index + 1}`;

/**
 * The steps of the build. Click a step to make it the current one: new blocks go into
 * it, and the Assign tool moves blocks into it. Below the list, the current step's
 * title and instructions can be edited. Steps are shown from 1, but the store counts
 * from 0, like the rest of the build data.
 */
export function StepsPanel({ store, limits }: StepsPanelProps) {
    const steps = useStore(store, (state) => state.build.steps);
    const blocks = useStore(store, (state) => state.build.blocks);
    const current = useStore(store, (state) => state.currentStep);
    const hideLater = useStore(store, (state) => state.hideLaterSteps);

    const counts = useMemo(
        () => countByStep(blocks, steps.length),
        [blocks, steps.length],
    );

    // Keeps the current step in view when the list is longer than its box. Only the
    // list scrolls (scrollIntoView would also move the whole sidebar).
    const list = useRef<HTMLOListElement>(null);
    useEffect(() => {
        const box = list.current;
        const item = box?.querySelector<HTMLElement>('[aria-pressed="true"]');

        if (!box || !item) {
            return;
        }

        if (item.offsetTop < box.scrollTop) {
            box.scrollTop = item.offsetTop;
        } else if (
            item.offsetTop + item.offsetHeight >
            box.scrollTop + box.clientHeight
        ) {
            box.scrollTop =
                item.offsetTop + item.offsetHeight - box.clientHeight;
        }
    }, [current, steps.length]);

    const step = steps[current];

    if (step === undefined) {
        return null;
    }

    return (
        <section>
            <div className="mb-2 flex items-baseline justify-between">
                <h2 className="text-xs font-bold tracking-wide uppercase">
                    Steps
                </h2>
                <span className="text-xs text-muted-foreground">
                    {steps.length} / {limits.steps}
                </span>
            </div>

            <ol
                ref={list}
                className="relative flex max-h-44 flex-col gap-1 overflow-y-auto p-1.5"
            >
                {steps.map((item, index) => (
                    <li key={index}>
                        <Button
                            variant="ghost"
                            size="sm"
                            aria-pressed={index === current}
                            className="w-full justify-start aria-pressed:border-foreground"
                            onClick={() =>
                                store.getState().setCurrentStep(index)
                            }
                        >
                            <span className="w-6 shrink-0 text-left font-bold">
                                {index + 1}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-left">
                                {item.title}
                            </span>
                            <span className="shrink-0 text-xs font-normal text-muted-foreground">
                                {counts[index]}
                            </span>
                        </Button>
                    </li>
                ))}
            </ol>

            <Button
                variant="outline"
                size="sm"
                className="mt-2 w-full"
                disabled={steps.length >= limits.steps}
                onClick={() => store.getState().addStep()}
            >
                <Plus />
                Add step
            </Button>

            <div className="mt-3 flex flex-col gap-2 rounded-md border-2 border-foreground p-2">
                <label className="flex flex-col gap-1 text-xs font-semibold">
                    Title
                    <Input
                        value={step.title}
                        maxLength={limits.step_title}
                        onChange={(event) =>
                            store.getState().updateStep(current, {
                                title: event.target.value,
                            })
                        }
                        // A step needs a title to be saved, so an empty one gets its name back.
                        onBlur={() => {
                            if (step.title.trim() === '') {
                                store.getState().updateStep(current, {
                                    title: stepName(current),
                                });
                            }
                        }}
                    />
                </label>

                <label className="flex flex-col gap-1 text-xs font-semibold">
                    Instructions
                    <Textarea
                        rows={3}
                        value={step.note ?? ''}
                        maxLength={limits.step_note}
                        placeholder="What to do in this step (optional)"
                        className="min-h-16"
                        onChange={(event) =>
                            store.getState().updateStep(current, {
                                note:
                                    event.target.value === ''
                                        ? null
                                        : event.target.value,
                            })
                        }
                    />
                </label>

                <p className="text-xs text-muted-foreground">
                    {counts[current]}{' '}
                    {counts[current] === 1 ? 'block' : 'blocks'} in this step.
                </p>

                <DeleteStepDialog
                    title={step.title}
                    previousTitle={steps[current - 1]?.title ?? ''}
                    blockCount={counts[current] ?? 0}
                    disabled={current === 0}
                    onConfirm={() => store.getState().deleteStep(current)}
                />

                {current === 0 && (
                    <p className="text-xs text-muted-foreground">
                        The first step stays.
                    </p>
                )}
            </div>

            <label className="mt-3 flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    checked={hideLater}
                    onChange={(event) =>
                        store.getState().setHideLaterSteps(event.target.checked)
                    }
                    className="size-4 accent-secondary"
                />
                Hide later steps
            </label>
            <p className="mt-1 text-xs text-muted-foreground">
                Shows the build as it looks at this step. Hidden blocks cannot
                be changed.
            </p>
        </section>
    );
}
