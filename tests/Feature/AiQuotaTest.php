<?php

use App\Enums\PhotoImportStatus;
use App\Models\PhotoImport;
use App\Models\User;
use App\Support\Ai\AiBudget;
use App\Support\Ai\AiQuota;
use Carbon\CarbonImmutable;

beforeEach(fn () => aiTestLimits());

it('counts the photos of this user and nobody else', function () {
    $user = User::factory()->create();

    PhotoImport::factory()->for($user)->count(2)->done()->create();
    PhotoImport::factory()->count(5)->done()->create(); // other users

    $quota = AiQuota::fromConfig();

    expect($quota->used($user))->toBe(2)
        ->and($quota->remaining($user))->toBe(1)
        ->and($quota->limit())->toBe(3);
});

it('counts what was accepted, and not what was blocked or failed before spending', function (PhotoImportStatus $status, int $cost, int $counted) {
    $user = User::factory()->create();

    PhotoImport::factory()->for($user)->state(['status' => $status, 'cost_micro_usd' => $cost])->create();

    expect(AiQuota::fromConfig()->used($user))->toBe($counted);
})->with([
    'queued' => [PhotoImportStatus::Queued, 0, 1],
    'processing' => [PhotoImportStatus::Processing, 0, 1],
    'done' => [PhotoImportStatus::Done, 2_000, 1],
    'failed after spending' => [PhotoImportStatus::Failed, 2_000, 1],
    'failed before spending' => [PhotoImportStatus::Failed, 0, 0],
    'blocked' => [PhotoImportStatus::Blocked, 0, 0],
]);

it('never says there are fewer than none left', function () {
    $user = User::factory()->create();
    PhotoImport::factory()->for($user)->count(5)->done()->create();

    expect(AiQuota::fromConfig()->remaining($user))->toBe(0);
});

it('starts again on the first of the next month', function () {
    $user = User::factory()->create();
    $lastSecondOfDecember = CarbonImmutable::parse('2026-12-31 23:59:59', 'UTC');

    PhotoImport::factory()->for($user)->count(3)->done()->state(['created_at' => $lastSecondOfDecember])->create();

    $quota = AiQuota::fromConfig();

    $this->travelTo($lastSecondOfDecember);
    expect($quota->used($user))->toBe(3)
        ->and($quota->remaining($user))->toBe(0);

    $this->travelTo($lastSecondOfDecember->addSecond()); // 2027-01-01 00:00:00
    expect($quota->used($user))->toBe(0)
        ->and($quota->remaining($user))->toBe(3)
        // December is still December when asked for.
        ->and($quota->used($user, $lastSecondOfDecember))->toBe(3);
});

it('puts the first second of a month in that month and not the one before', function () {
    $user = User::factory()->create();
    $firstSecondOfJanuary = CarbonImmutable::parse('2027-01-01 00:00:00', 'UTC');

    PhotoImport::factory()->for($user)->done()->state(['created_at' => $firstSecondOfJanuary])->create();

    $quota = AiQuota::fromConfig();

    expect($quota->used($user, $firstSecondOfJanuary))->toBe(1)
        ->and($quota->used($user, $firstSecondOfJanuary->subSecond()))->toBe(0);
});

it('gives the photo back when the job fails before any money was spent', function () {
    $user = User::factory()->create();
    $import = PhotoImport::factory()->for($user)->processing()->create();
    $budget = AiBudget::fromConfig();
    $quota = AiQuota::fromConfig();

    $budget->reserve($import);
    expect($quota->used($user))->toBe(1);

    // The provider was down: release the money, then mark the job failed.
    $budget->release($import);
    $import->forceFill(['status' => PhotoImportStatus::Failed, 'error_code' => 'provider_unavailable'])->save();

    expect($quota->used($user))->toBe(0)
        ->and($quota->remaining($user))->toBe(3);
});

it('keeps the photo used when the job fails after the provider answered', function () {
    $user = User::factory()->create();
    $import = PhotoImport::factory()->for($user)->processing()->create();
    $budget = AiBudget::fromConfig();

    $budget->reserve($import);
    $budget->settle($import, 1_000, 300); // the tokens were spent, even though the plan turned out to be wrong
    $import->forceFill(['status' => PhotoImportStatus::Failed, 'error_code' => 'box_out_of_bounds'])->save();

    expect(AiQuota::fromConfig()->used($user))->toBe(1);
});
