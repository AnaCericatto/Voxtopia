import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
    cropRect,
    initialView,
    MAX_ZOOM,
    panView,
    zoomView,
} from '@/lib/avatar-crop';
import type { CropView } from '@/lib/avatar-crop';

/** The preview, in CSS pixels. It matches the `size-64` class of the canvas. */
const PREVIEW = 256;

/** The photo that is sent: bigger than the stored one, so the server resizes it down. */
const OUTPUT = 512;

/** How far an arrow key moves the photo, in pixels of the preview. */
const KEY_STEP = 16;

const sizeOf = (image: HTMLImageElement) => ({
    width: image.naturalWidth,
    height: image.naturalHeight,
});

type AvatarCropperProps = {
    /** The photo that was chosen. The dialog is open while there is one. */
    image: HTMLImageElement | null;
    saving: boolean;
    /** What the server said about the photo, if it refused it. */
    error?: string;
    onCancel: () => void;
    /** The cropped photo, ready to upload. */
    onSave: (file: File) => void;
};

/** Choose the part of a photo that becomes the avatar: drag to move, slide to zoom. */
export function AvatarCropper({
    image,
    saving,
    error,
    onCancel,
    onSave,
}: AvatarCropperProps) {
    return (
        <Dialog
            open={image !== null}
            onOpenChange={(open) => {
                if (!open && !saving) {
                    onCancel();
                }
            }}
        >
            <DialogContent>
                <DialogTitle>Crop your photo</DialogTitle>
                <DialogDescription>
                    Drag the photo to move it, and use the slider to zoom. The
                    circle is what people will see.
                </DialogDescription>

                {image !== null && (
                    <CropEditor
                        key={image.src}
                        image={image}
                        saving={saving}
                        error={error}
                        onCancel={onCancel}
                        onSave={onSave}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}

type CropEditorProps = Omit<AvatarCropperProps, 'image'> & {
    image: HTMLImageElement;
};

function CropEditor({
    image,
    saving,
    error,
    onCancel,
    onSave,
}: CropEditorProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const lastPointer = useRef<{ x: number; y: number } | null>(null);
    const [view, setView] = useState<CropView>(() =>
        initialView(sizeOf(image)),
    );
    const [failed, setFailed] = useState(false);

    // Draws the preview. The canvas is outside React, so an effect keeps it in step with the view.
    useEffect(() => {
        const context = canvasRef.current?.getContext('2d');

        if (!context) {
            return;
        }

        const rect = cropRect(sizeOf(image), view);

        context.clearRect(0, 0, PREVIEW, PREVIEW);
        context.drawImage(
            image,
            rect.x,
            rect.y,
            rect.side,
            rect.side,
            0,
            0,
            PREVIEW,
            PREVIEW,
        );
    }, [image, view]);

    const move = (dx: number, dy: number, boxSize: number) => {
        setView((current) => panView(sizeOf(image), current, dx, dy, boxSize));
    };

    const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        lastPointer.current = { x: event.clientX, y: event.clientY };
    };

    const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
        const last = lastPointer.current;

        if (last === null) {
            return;
        }

        move(
            event.clientX - last.x,
            event.clientY - last.y,
            event.currentTarget.getBoundingClientRect().width,
        );
        lastPointer.current = { x: event.clientX, y: event.clientY };
    };

    const onKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
        const steps: Record<string, [number, number]> = {
            ArrowLeft: [-KEY_STEP, 0],
            ArrowRight: [KEY_STEP, 0],
            ArrowUp: [0, -KEY_STEP],
            ArrowDown: [0, KEY_STEP],
        };
        const step = steps[event.key];

        if (step !== undefined) {
            event.preventDefault();
            move(step[0], step[1], PREVIEW);
        }
    };

    const save = () => {
        const output = document.createElement('canvas');
        output.width = OUTPUT;
        output.height = OUTPUT;

        const context = output.getContext('2d');

        if (!context) {
            setFailed(true);

            return;
        }

        const rect = cropRect(sizeOf(image), view);

        context.drawImage(
            image,
            rect.x,
            rect.y,
            rect.side,
            rect.side,
            0,
            0,
            OUTPUT,
            OUTPUT,
        );

        // Drawing on a canvas also drops everything hidden in the original file (like GPS data).
        output.toBlob(
            (blob) => {
                if (blob === null) {
                    setFailed(true);

                    return;
                }

                setFailed(false);
                onSave(new File([blob], 'avatar', { type: blob.type }));
            },
            'image/webp',
            0.9,
        );
    };

    const message =
        error ?? (failed ? 'The photo could not be prepared.' : null);

    return (
        <>
            <div className="flex flex-col items-center gap-4">
                <canvas
                    ref={canvasRef}
                    width={PREVIEW}
                    height={PREVIEW}
                    tabIndex={0}
                    role="img"
                    aria-label="Photo preview. Drag it, or use the arrow keys, to move it."
                    className="size-64 cursor-grab touch-none rounded-full border-2 border-foreground bg-muted focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={() => (lastPointer.current = null)}
                    onPointerCancel={() => (lastPointer.current = null)}
                    onKeyDown={onKeyDown}
                />

                <div className="flex w-full max-w-64 items-center gap-3">
                    <Label htmlFor="avatar-zoom">Zoom</Label>
                    <input
                        id="avatar-zoom"
                        type="range"
                        min={1}
                        max={MAX_ZOOM}
                        step={0.01}
                        value={view.zoom}
                        onChange={(event) =>
                            setView((current) =>
                                zoomView(
                                    sizeOf(image),
                                    current,
                                    Number(event.target.value),
                                ),
                            )
                        }
                        className="w-full accent-foreground"
                    />
                </div>

                {message !== null && (
                    <p role="alert" className="text-sm text-destructive">
                        {message}
                    </p>
                )}
            </div>

            <DialogFooter className="gap-2">
                <Button
                    variant="secondary"
                    onClick={onCancel}
                    disabled={saving}
                >
                    Cancel
                </Button>
                <Button onClick={save} disabled={saving}>
                    {saving ? 'Saving…' : 'Save photo'}
                </Button>
            </DialogFooter>
        </>
    );
}
