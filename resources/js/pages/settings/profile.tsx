import { Form, Head } from '@inertiajs/react';
import { useState } from 'react';
import PasswordInput from '@/components/password-input';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import { AvatarUpload } from '@/components/avatar/avatar-upload';
import DeleteUser from '@/components/delete-user';
import { FormField } from '@/components/form-field';
import Heading from '@/components/heading';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuthUser } from '@/hooks/use-auth-user';
import { edit } from '@/routes/profile';
import { send } from '@/routes/verification';

type Props = {
    mustVerifyEmail: boolean;
    status?: string;
    bioMaxLength: number;
};

export default function Profile({
    mustVerifyEmail,
    status,
    bioMaxLength,
}: Props) {
    const user = useAuthUser();
    const [email, setEmail] = useState(user.email);
    const emailChanged =
        email.trim().toLowerCase() !== user.email.toLowerCase();

    return (
        <>
            <Head title="Profile settings" />

            <h1 className="sr-only">Profile settings</h1>

            <div className="space-y-6">
                <div className="space-y-6">
                    <Heading
                        variant="small"
                        title="Photo"
                        description="Shown on your public page and in the menu"
                    />

                    <AvatarUpload user={user} />
                </div>
                <Heading
                    variant="small"
                    title="Profile"
                    description="Update your name, username, email address and bio"
                />

                <Form
                    {...ProfileController.update.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    resetOnSuccess={['current_password']}
                    className="space-y-6"
                >
                    {({ processing, errors }) => (
                        <>
                            <FormField
                                id="name"
                                label="Name"
                                error={errors.name}
                            >
                                <Input
                                    id="name"
                                    defaultValue={user.name}
                                    name="name"
                                    required
                                    autoComplete="name"
                                    placeholder="Full name"
                                />
                            </FormField>

                            <FormField
                                id="username"
                                label="Username"
                                error={errors.username}
                            >
                                <Input
                                    id="username"
                                    defaultValue={user.username}
                                    name="username"
                                    required
                                    autoComplete="username"
                                    placeholder="Username"
                                />
                            </FormField>

                            <FormField
                                id="email"
                                label="Email address"
                                error={errors.email}
                            >
                                <Input
                                    id="email"
                                    type="email"
                                    defaultValue={user.email}
                                    name="email"
                                    required
                                    autoComplete="username"
                                    placeholder="Email address"
                                    onChange={(event) =>
                                        setEmail(event.target.value)
                                    }
                                />
                            </FormField>

                            {(emailChanged || errors.current_password) && (
                                <FormField
                                    id="current_password"
                                    label="Current password"
                                    error={errors.current_password}
                                >
                                    <PasswordInput
                                        id="current_password"
                                        name="current_password"
                                        autoComplete="current-password"
                                        placeholder="Needed to change your email address"
                                    />
                                </FormField>
                            )}

                            {mustVerifyEmail &&
                                user.email_verified_at === null && (
                                    <div>
                                        <p className="-mt-4 text-sm text-muted-foreground">
                                            Your email address is unverified.{' '}
                                            <TextLink href={send()} as="button">
                                                Click here to re-send the
                                                verification email.
                                            </TextLink>
                                        </p>

                                        {status ===
                                            'verification-link-sent' && (
                                            <div
                                                role="status"
                                                className="mt-2 text-sm font-medium text-green-700"
                                            >
                                                A new verification link has been
                                                sent to your email address.
                                            </div>
                                        )}
                                    </div>
                                )}

                            <FormField id="bio" label="Bio" error={errors.bio}>
                                <Textarea
                                    id="bio"
                                    name="bio"
                                    maxLength={bioMaxLength}
                                    defaultValue={user.bio ?? ''}
                                    placeholder="Tell people what you build"
                                />
                            </FormField>

                            <Button
                                disabled={processing}
                                data-test="update-profile-button"
                            >
                                Save
                            </Button>
                        </>
                    )}
                </Form>
            </div>

            <DeleteUser />
        </>
    );
}

Profile.layout = {
    breadcrumbs: [
        {
            title: 'Profile settings',
            href: edit(),
        },
    ],
};
