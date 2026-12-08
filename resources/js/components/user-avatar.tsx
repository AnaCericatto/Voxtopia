import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useInitials } from '@/hooks/use-initials';
import { cn } from '@/lib/utils';

type UserAvatarProps = {
    /** The name gives the initials. With an `avatar_url` the photo shows instead. */
    user: { name: string; avatar_url?: string | null };
    className?: string;
};

/** A round photo of the user, or their initials when there is no photo. */
export function UserAvatar({ user, className }: UserAvatarProps) {
    const getInitials = useInitials();

    return (
        <Avatar
            className={cn('size-8 overflow-hidden rounded-full', className)}
        >
            {user.avatar_url && (
                <AvatarImage src={user.avatar_url} alt={user.name} />
            )}
            <AvatarFallback className="rounded-lg bg-neutral-200 text-black dark:bg-neutral-700 dark:text-white">
                {getInitials(user.name)}
            </AvatarFallback>
        </Avatar>
    );
}
