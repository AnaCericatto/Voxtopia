<?php

use App\Enums\PhotoImportRefusal;
use App\Enums\PhotoImportStatus;
use App\Models\PhotoImport;
use App\Support\Ai\AiBudget;
use App\Support\Ai\PhotoImportRefused;
use Carbon\CarbonImmutable;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Support\Facades\DB;

// aiTestLimits(): one call reserves 200,000 micro-dollars, and the month holds 500,000.
beforeEach(fn () => aiTestLimits());

it('holds the worst case of one call for the import', function () {
    $import = runningImport();

    $held = AiBudget::fromConfig()->reserve($import);

    expect($held)->toBe(AI_WORST_CASE)
        ->and($import->reserved_micro_usd)->toBe(AI_WORST_CASE)
        ->and($import->cost_micro_usd)->toBe(0)
        ->and(AiBudget::fromConfig()->spent())->toBe(AI_WORST_CASE)
        ->and(AiBudget::fromConfig()->remaining())->toBe(300_000);
});

it('refuses a reservation that would pass the limit, and leaves the import as it was', function () {
    $budget = AiBudget::fromConfig();

    $budget->reserve(runningImport());
    $budget->reserve(runningImport()); // 400,000 of 500,000
    $third = runningImport();

    try {
        $budget->reserve($third); // 600,000: over
        $this->fail('The reservation should have been refused.');
    } catch (PhotoImportRefused $e) {
        expect($e->reason)->toBe(PhotoImportRefusal::BudgetExceeded);
    }

    expect($third->fresh()?->reserved_micro_usd)->toBe(0)
        ->and($budget->spent())->toBe(400_000);
});

it('allows a reservation that reaches the limit exactly', function () {
    aiTestLimits(budget: 400_000);
    $budget = AiBudget::fromConfig();

    $budget->reserve(runningImport());
    $budget->reserve(runningImport());

    expect($budget->spent())->toBe(400_000)
        ->and($budget->remaining())->toBe(0);
});

it('counts the money already spent by other imports this month', function (int $alreadySpent, bool $allowed) {
    PhotoImport::factory()->done($alreadySpent)->create();

    $reserve = fn () => AiBudget::fromConfig()->reserve(runningImport());

    if ($allowed) {
        expect($reserve())->toBe(AI_WORST_CASE);
    } else {
        expect($reserve)->toThrow(PhotoImportRefused::class);
    }
})->with([
    'room to spare' => [100_000, true],
    'exactly the limit' => [300_000, true],
    'one micro-dollar too much' => [300_001, false],
    'nothing left' => [500_000, false],
]);

it('counts a reservation that is not settled yet, so two jobs cannot overshoot', function () {
    aiTestLimits(budget: 300_000); // room for one call, not two
    $budget = AiBudget::fromConfig();

    $budget->reserve(runningImport());

    // Neither job has cost anything yet. If only real costs counted, the second would pass.
    expect(fn () => $budget->reserve(runningImport()))->toThrow(PhotoImportRefused::class);
});

it('holds the budget lock while the reservation is written', function () {
    // A second connection is another session, like another queue worker. While a reservation is being
    // written, that session must not be able to take the lock the reservation holds.
    config(['database.connections.probe' => config('database.connections.'.config()->string('database.default'))]);

    $import = runningImport();
    $lockWasHeld = null;

    DB::listen(function (QueryExecuted $query) use (&$lockWasHeld): void {
        if ($lockWasHeld !== null || ! str_starts_with($query->sql, 'update "photo_imports"')) {
            return;
        }

        $row = DB::connection('probe')->selectOne('select pg_try_advisory_lock(?) as got', [AiBudget::LOCK_KEY]);

        if ($row->got) {
            DB::connection('probe')->select('select pg_advisory_unlock(?)', [AiBudget::LOCK_KEY]);
        }

        $lockWasHeld = ! $row->got;
    });

    AiBudget::fromConfig()->reserve($import);

    DB::purge('probe');

    expect($lockWasHeld)->toBeTrue();
});

it('does not reserve twice for a job that is run again', function () {
    $import = runningImport();
    $budget = AiBudget::fromConfig();

    $budget->reserve($import);
    $again = $budget->reserve($import);

    expect($again)->toBe(AI_WORST_CASE)
        ->and($budget->spent())->toBe(AI_WORST_CASE);
});

it('only reserves for an import that is queued or running', function (PhotoImportStatus $status) {
    $import = PhotoImport::factory()->state(['status' => $status])->create();

    AiBudget::fromConfig()->reserve($import);
})->with([PhotoImportStatus::Done, PhotoImportStatus::Failed, PhotoImportStatus::Blocked])
    ->throws(LogicException::class);

it('swaps the reservation for the real cost and gives the rest back', function () {
    aiTestLimits(budget: 300_000); // room for one reservation only
    $budget = AiBudget::fromConfig();
    $first = runningImport();

    $budget->reserve($first);
    $cost = $budget->settle($first, inputTokens: 10_000, outputTokens: 5_000);

    expect($cost)->toBe(15_000)
        ->and($first->reserved_micro_usd)->toBe(0)
        ->and($first->cost_micro_usd)->toBe(15_000)
        ->and($first->input_tokens)->toBe(10_000)
        ->and($first->output_tokens)->toBe(5_000)
        ->and($budget->spent())->toBe(15_000);

    // The 185,000 that was not used is free again: without that, this second job could not run.
    expect($budget->reserve(runningImport()))->toBe(AI_WORST_CASE);
});

it('stores the cost as whole numbers', function () {
    $import = runningImport();
    $budget = AiBudget::fromConfig();

    $budget->reserve($import);
    $budget->settle($import, 1, 1);

    $stored = $import->fresh();

    expect($stored?->cost_micro_usd)->toBeInt()->toBe(2)
        ->and($stored?->reserved_micro_usd)->toBeInt()
        ->and($budget->spent())->toBeInt();
});

it('rounds the real cost up, so many tiny calls cannot cost nothing', function () {
    config(['ai.prices.input_micro_usd_per_million' => 1, 'ai.prices.output_micro_usd_per_million' => 1]);
    $import = runningImport();
    $budget = AiBudget::fromConfig();

    $budget->reserve($import);

    expect($budget->settle($import, 1, 0))->toBe(1);
});

it('does not settle an import that holds no reservation', function () {
    AiBudget::fromConfig()->settle(runningImport(), 100, 100);
})->throws(LogicException::class);

it('does not settle with a negative number of tokens', function () {
    $import = runningImport();
    $budget = AiBudget::fromConfig();
    $budget->reserve($import);

    $budget->settle($import, -1, 0);
})->throws(InvalidArgumentException::class);

it('gives the money back when the job fails before any was spent', function () {
    aiTestLimits(budget: 300_000);
    $budget = AiBudget::fromConfig();
    $failing = runningImport();

    $budget->reserve($failing);
    expect(fn () => $budget->reserve(runningImport()))->toThrow(PhotoImportRefused::class);

    $budget->release($failing);
    $failing->forceFill(['status' => PhotoImportStatus::Failed, 'error_code' => 'provider_timeout'])->save();

    expect($failing->reserved_micro_usd)->toBe(0)
        ->and($failing->cost_micro_usd)->toBe(0)
        ->and($budget->spent())->toBe(0)
        ->and($budget->reserve(runningImport()))->toBe(AI_WORST_CASE);
});

it('does nothing when asked to release an import that holds no reservation', function () {
    $import = runningImport();
    $budget = AiBudget::fromConfig();

    $budget->reserve($import);
    $budget->settle($import, 1_000, 1_000);

    // A settled import has a real cost. Releasing it again must not wipe that.
    $budget->release($import);

    expect($import->fresh()?->cost_micro_usd)->toBe(2_000);
});

it('refuses to mark an import finished while it still holds a reservation', function () {
    $import = runningImport();
    AiBudget::fromConfig()->reserve($import);

    // The database check: a job that forgot to settle or release cannot end with the money still held.
    expect(databaseErrorOf(fn () => $import->forceFill(['status' => PhotoImportStatus::Done])->save()))->toBe(DB_CHECK);
});

it('starts a new month with a new budget', function () {
    $december = CarbonImmutable::parse('2026-12-20 12:00:00', 'UTC');
    PhotoImport::factory()->done(500_000)->state(['created_at' => $december])->create();

    $this->travelTo($december);
    expect(AiBudget::fromConfig()->remaining())->toBe(0);

    $this->travelTo($december->addMonth()->startOfMonth()); // 2027-01-01
    $budget = AiBudget::fromConfig();

    expect($budget->spent())->toBe(0)
        ->and($budget->reserve(runningImport()))->toBe(AI_WORST_CASE)
        // The old month still says what it said.
        ->and($budget->spent($december))->toBe(500_000);
});

it('keeps an import in the month it was made, even if the job finishes later', function () {
    $lastNightOfDecember = CarbonImmutable::parse('2026-12-31 23:59:00', 'UTC');
    $import = PhotoImport::factory()->processing()->state(['created_at' => $lastNightOfDecember])->create();

    $this->travelTo($lastNightOfDecember->addMinutes(5)); // it is January now
    AiBudget::fromConfig()->reserve($import);

    expect(AiBudget::fromConfig()->spent($lastNightOfDecember))->toBe(AI_WORST_CASE)
        ->and(AiBudget::fromConfig()->spent())->toBe(0);
});
