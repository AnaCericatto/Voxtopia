<?php

namespace App\Http\Controllers;

use App\Enums\BuildVisibility;
use App\Http\Resources\ProfileBuildResource;
use App\Models\Build;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class UserProfileController extends Controller
{
    /**
     * The public page of a person: name, @username, bio, when they joined, and their public
     * builds. Open to guests (see the route). Unlisted and private builds never appear here.
     * A person has at most 50 builds, so there is no pagination.
     */
    public function show(Request $request, string $username): Response
    {
        // Usernames are stored in lowercase, so /u/ANA finds the same person as /u/ana.
        $user = User::query()->where('username', User::normalizeUsername($username))->firstOrFail();

        // A profile exists once the email is verified, so fake sign-ups leave no public page.
        // The person can still see their own while they wait.
        if ($user->email_verified_at === null && $request->user()?->id !== $user->id) {
            abort(404);
        }

        // Anything but "liked" is the default, so a mistyped link still opens the page.
        $sort = $request->query('sort') === 'liked' ? 'liked' : 'newest';

        // Not the `data` column: it can weigh half a megabyte per build.
        $query = $user->builds()
            ->where('visibility', BuildVisibility::Public->value)
            ->select(['id', 'user_id', 'title', 'block_count', 'likes_count', 'created_at']);

        $builds = ($sort === 'liked'
            ? $query->orderByDesc('likes_count')->orderByDesc('created_at')
            : $query->orderByDesc('created_at'))
            ->orderByDesc('id')
            ->get();

        return Inertia::render('users/show', [
            // Never the email.
            'profile' => [
                'name' => $user->name,
                'username' => $user->username,
                'bio' => $user->bio,
                'avatar_url' => $user->avatarUrl(),
                'member_since' => $user->created_at,
            ],
            'stats' => [
                'builds' => $builds->count(),
                'likes' => $builds->reduce(fn (int $total, Build $build): int => $total + $build->likes_count, 0),
            ],
            'builds' => ProfileBuildResource::collection($builds),
            'sort' => $sort,
        ]);
    }
}
