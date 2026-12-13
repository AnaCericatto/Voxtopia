<?php

use App\Models\Build;
use App\Models\User;
use Illuminate\Console\Scheduling\Event;
use Illuminate\Console\Scheduling\Schedule;

it('removes builds deleted more than the retention days ago, and only those', function () {
    $user = User::factory()->create();
    $old = profileBuild($user, 'public');
    $recent = profileBuild($user, 'public');
    $live = profileBuild($user, 'public');

    $old->delete();
    $recent->delete();

    // The query builder, so the dates are set by hand: the model would set "now".
    Build::withTrashed()->whereKey($old->id)->toBase()->update(['deleted_at' => now()->subDays(8)]);
    Build::withTrashed()->whereKey($recent->id)->toBase()->update(['deleted_at' => now()->subDays(6)]);

    $this->artisan('model:prune', ['--model' => Build::class])->assertSuccessful();

    expect(Build::withTrashed()->find($old->id))->toBeNull()
        ->and(Build::withTrashed()->find($recent->id))->not->toBeNull()
        ->and(Build::find($live->id))->not->toBeNull();
});

it('keeps a copy when its original is removed for good', function () {
    $user = User::factory()->create();
    $original = profileBuild($user, 'public');
    $copy = profileBuild($user, 'private', ['forked_from_id' => $original->id]);

    $original->delete();
    Build::withTrashed()->whereKey($original->id)->toBase()->update(['deleted_at' => now()->subDays(8)]);

    $this->artisan('model:prune', ['--model' => Build::class])->assertSuccessful();

    expect($copy->fresh())->not->toBeNull()
        ->and($copy->fresh()?->forked_from_id)->toBeNull();
});

it('is scheduled to run every day, at midnight', function () {
    // Running a console command loads routes/console.php, where the schedule is written.
    $this->artisan('schedule:list')->assertSuccessful();

    $events = collect(app(Schedule::class)->events())
        ->filter(fn (Event $event) => str_contains((string) $event->command, 'model:prune'))
        ->values();

    // One entry (not two), and its cron expression is "every day at 00:00": a change to weekly fails here.
    expect($events)->toHaveCount(1)
        ->and($events->first()?->expression)->toBe('0 0 * * *');
});
