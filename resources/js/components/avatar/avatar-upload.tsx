import { router } from '@inertiajs/react';
import { Camera, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import AvatarController from '@/actions/App/Http/Controllers/Settings/AvatarController';
import { AvatarCropper } from '@/components/avatar/avatar-cropper';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/user-avatar';
import type { User } from '@/types';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

/** A phone photo is a few megabytes. This only stops a file that would make the browser struggle. */
const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;

/** The photo in the profile settings: choose one, crop it, or go back to the initials. */
export function AvatarUpload({ user }: { user: User }) {
    const input = useRef<HTMLInputElement>(null);
    const [image, setImage] = useState<HTMLImageElement | null>(null);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<string>();

    const load = (file: File) => {
        const url = URL.createObjectURL(file);
        const photo = new Image();

        photo.onload = () => {
            URL.revokeObjectURL(url);
            setImage(photo);
        };
        photo.onerror = () => {
            URL.revokeObjectURL(url);
            setMessage('That file could not be read as an image.');
        };
        photo.src = url;
    };

    const choose = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];

        // Empty the input, so choosing the same file again still counts as a change.
        event.target.value = '';
        setMessage(undefined);

        if (file === undefined) {
            return;
        }

        if (!ACCEPTED.includes(file.type)) {
            setMessage('Choose a JPEG, PNG or WebP photo.');

            return;
        }

        if (file.size > MAX_ORIGINAL_BYTES) {
            setMessage('That photo is bigger than 25 MB.');

            return;
        }

        load(file);
    };

    const upload = (file: File) => {
        router.post(
            AvatarController.store.url(),
            { avatar: file },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setSaving(true),
                onSuccess: () => {
                    setImage(null);
                    setMessage(undefined);
                },
                onError: (errors) =>
                    setMessage(
                        errors.avatar ?? 'The photo could not be saved.',
                    ),
                onFinish: () => setSaving(false),
            },
        );
    };

    const remove = () => {
        router.delete(AvatarController.destroy.url(), {
            preserveScroll: true,
        });
    };

    return (
        <div className="flex flex-wrap items-center gap-4">
            <UserAvatar user={user} className="size-20 text-xl" />

            <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => input.current?.click()}
                    >
                        <Camera />
                        {user.avatar_url ? 'Change photo' : 'Add a photo'}
                    </Button>

                    {user.avatar_url && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={remove}
                        >
                            <Trash2 />
                            Remove photo
                        </Button>
                    )}
                </div>

                <p className="text-sm text-muted-foreground">
                    JPEG, PNG or WebP. You can choose the part to show next.
                </p>

                {message !== undefined && image === null && (
                    <p role="alert" className="text-sm text-destructive">
                        {message}
                    </p>
                )}
            </div>

            <input
                ref={input}
                type="file"
                accept={ACCEPTED.join(',')}
                className="hidden"
                onChange={choose}
                data-test="avatar-input"
            />

            <AvatarCropper
                image={image}
                saving={saving}
                error={message}
                onCancel={() => {
                    setImage(null);
                    setMessage(undefined);
                }}
                onSave={upload}
            />
        </div>
    );
}
