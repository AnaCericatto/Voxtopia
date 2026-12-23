<?php

use App\Enums\PhotoImportRefusal;
use App\Enums\PhotoImportStatus;
use App\Models\PhotoImport;
use App\Models\User;
use App\Support\Ai\AiBudget;
use App\Support\Ai\AiQuota;
use Carbon\CarbonImmutable;

beforeEach(fn () => aiTestLimits());

it('accepts a photo and records a queued import for the user', function () {
    $user = User::factory()->create();

    $import = startFor($user);

    expect($import->exists)->toBeTrue()
        ->and($import->user_id)->toBe($user->id)
        ->and($import->status)->toBe(PhotoImportStatus::Queued)
        ->and($import->provider)->toBe('fake')
        ->and($import->reserved_micro_usd)->toBe(0)
        ->and($import->cost_micro_usd)->toBe(0)
        ->and(PhotoImport::count())->toBe(1);
});

it('refuses a second photo while one is queued or running', function (PhotoImportStatus $status) {
    $user = User::factory()->create();
    PhotoImport::factory()->for($user)->state(['status' => $status])->create();

    expect(refusalOf(fn () => startFor($user)))->toBe(PhotoImportRefusal::AlreadyRunning)
        ->and(PhotoImport::count())->toBe(1);
})->with([PhotoImportStatus::Queued, PhotoImportStatus::Processing]);

it('accepts another photo once the last one has ended', function (PhotoImportStatus $status) {
    $user = User::factory()->create();
    PhotoImport::factory()->for($user)->state(['status' => $status])->create();

    expect(startFor($user)->status)->toBe(PhotoImportStatus::Queued);
})->with([PhotoImportStatus::Done, PhotoImportStatus::Failed, PhotoImportStatus::Blocked]);

it('does not let one user wait for another', function () {
    PhotoImport::factory()->processing()->create();

    expect(startFor(User::factory()->create())->status)->toBe(PhotoImportStatus::Queued);
});

it('refuses the photo after the third of the month', function () {
    $user = User::factory()->create();

    foreach (range(1, 3) as $ignored) {
        startFor($user)->forceFill(['status' => PhotoImportStatus::Done])->save();
    }

    expect(refusalOf(fn () => startFor($user)))->toBe(PhotoImportRefusal::QuotaExceeded)
        ->and(PhotoImport::count())->toBe(3);
});

it('gives the photo back when an import failed before spending anything', function () {
    $user = User::factory()->create();
    PhotoImport::factory()->for($user)->count(2)->done(1_000)->create();
    PhotoImport::factory()->for($user)->failed()->create(); // no cost: does not count

    expect(startFor($user)->status)->toBe(PhotoImportStatus::Queued);
});

it('does not count a blocked import as a photo', function () {
    $user = User::factory()->create();
    PhotoImport::factory()->for($user)->count(3)->blocked()->create();

    expect(startFor($user)->status)->toBe(PhotoImportStatus::Queued);
});

it('accepts photos again in the next month', function () {
    $user = User::factory()->create();
    $december = CarbonImmutable::parse('2026-12-15 12:00:00', 'UTC');
    PhotoImport::factory()->for($user)->count(3)->done(1_000)->state(['created_at' => $december])->create();

    $this->travelTo($december);
    expect(refusalOf(fn () => startFor($user)))->toBe(PhotoImportRefusal::QuotaExceeded);

    $this->travelTo($december->addMonth()->startOfMonth());
    expect(startFor($user)->status)->toBe(PhotoImportStatus::Queued);
});

// The end-to-end case the issue asks for: both limits are tried, and both say no.
it('refuses to go over either limit', function () {
    $budget = AiBudget::fromConfig(); // 500,000 micro-dollars, 200,000 a call

    // 1. The user's quota: three photos are accepted and finished, the fourth is refused.
    $user = User::factory()->create();

    foreach (range(1, 3) as $ignored) {
        $import = startFor($user);
        $budget->reserve($import);
        $budget->settle($import, 1_000, 1_000);
        $import->forceFill(['status' => PhotoImportStatus::Done])->save();
    }

    expect(refusalOf(fn () => startFor($user)))->toBe(PhotoImportRefusal::QuotaExceeded)
        ->and(AiQuota::fromConfig()->remaining($user))->toBe(0);

    // 2. The money: the three calls cost 6,000. Two more calls fit, the third does not.
    $first = startFor(User::factory()->create());
    $second = startFor(User::factory()->create());
    $third = startFor(User::factory()->create());

    $budget->reserve($first);
    $budget->reserve($second);

    expect(refusalOf(fn () => $budget->reserve($third)))->toBe(PhotoImportRefusal::BudgetExceeded)
        ->and($budget->spent())->toBe(6_000 + 2 * AI_WORST_CASE)
        ->and($budget->spent())->toBeLessThanOrEqual($budget->limit());
});
