<?php

namespace App\Support\Ai;

use App\Enums\PhotoImportRefusal;
use App\Models\PhotoImport;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use LogicException;

/**
 * The money all users together may spend on the AI in a calendar month (`ai.budget.monthly_micro_usd`).
 *
 * How it works, in the order a job meets it:
 *  1. `reserve()`  before the call: holds the worst case the call could cost. Refused if that would pass the limit.
 *  2. `settle()`   after the call: swaps the reservation for what it really cost (always less or equal).
 *     `release()`  instead of settle, when the job failed before anything was spent.
 *
 * The ledger is the `photo_imports` table: what an import takes out of the month is `reserved_micro_usd +
 * cost_micro_usd` (one of the two is always zero). Nothing is kept in a separate counter, so there is
 * nothing to get out of step.
 *
 * Two jobs reserving at the same time cannot both pass: `reserve()` takes a Postgres advisory lock for
 * the length of its transaction, so the second one waits for the first to commit and then sees its reservation
 * in the sum. A lock on one row would not do, because the new reservation is a different row and
 * "the sum of the month" is not a row at all.
 */
final class AiBudget
{
    /** The number of the lock. Any fixed number will do, as long as nothing else uses it. */
    public const LOCK_KEY = 6_283_001;

    public function __construct(
        private readonly AiPrices $prices,
        private readonly int $monthlyMicroUsd,
    ) {}

    public static function fromConfig(): self
    {
        return new self(AiPrices::fromConfig(), config()->integer('ai.budget.monthly_micro_usd'));
    }

    public function limit(): int
    {
        return $this->monthlyMicroUsd;
    }

    /**
     * Spent and reserved together, for the month of `$at`.
     */
    public function spent(?CarbonInterface $at = null): int
    {
        return $this->spentInMonthOf($at ?? now(), null);
    }

    public function remaining(?CarbonInterface $at = null): int
    {
        return max(0, $this->monthlyMicroUsd - $this->spent($at));
    }

    /**
     * Holds the worst case of one call for the import, in the month the import was made.
     * Calling it again for an import that already holds a reservation changes nothing (a retried job).
     *
     * @return int the micro-dollars the import now holds
     *
     * @throws PhotoImportRefused when the reservation would take the month over its limit
     * @throws LogicException when the import is not queued or running
     */
    public function reserve(PhotoImport $import): int
    {
        return DB::transaction(function () use ($import): int {
            // First, so that everyone who reserves waits here, one at a time.
            DB::select('select pg_advisory_xact_lock(?)', [self::LOCK_KEY]);

            $row = $this->lock($import);

            if (! $row->status->isActive()) {
                throw new LogicException('Only a queued or running photo import can reserve budget.');
            }

            if ($row->reserved_micro_usd > 0) {
                $import->refresh();

                return $row->reserved_micro_usd;
            }

            $worstCase = $this->prices->worstCase();
            $others = $this->spentInMonthOf($row->created_at ?? now(), $row);

            if ($others + $worstCase > $this->monthlyMicroUsd) {
                throw new PhotoImportRefused(PhotoImportRefusal::BudgetExceeded);
            }

            $row->forceFill(['reserved_micro_usd' => $worstCase])->save();
            $import->refresh();

            return $worstCase;
        });
    }

    /**
     * Replaces the reservation with the real cost of the call. The unused part goes back to the budget.
     *
     * @return int the cost, in micro-dollars
     *
     * @throws LogicException when the import holds no reservation
     */
    public function settle(PhotoImport $import, int $inputTokens, int $outputTokens): int
    {
        // Counts the tokens first, so a bad number is refused before any lock is taken.
        $cost = $this->prices->cost($inputTokens, $outputTokens);

        return DB::transaction(function () use ($import, $inputTokens, $outputTokens, $cost): int {
            $row = $this->lock($import);

            if ($row->reserved_micro_usd === 0) {
                throw new LogicException('This photo import holds no reservation to settle.');
            }

            // The real cost is written even if it is above the reservation (the provider went past
            // max_tokens): the books must say what was really spent. That cannot happen if the cap is set.
            $row->forceFill([
                'input_tokens' => $inputTokens,
                'output_tokens' => $outputTokens,
                'cost_micro_usd' => $cost,
                'reserved_micro_usd' => 0,
            ])->save();
            $import->refresh();

            return $cost;
        });
    }

    /**
     * Gives the reservation back, for a job that ended before the provider spent anything. Does nothing
     * when the import holds no reservation. Never call it after tokens were spent: settle instead.
     */
    public function release(PhotoImport $import): void
    {
        DB::transaction(function () use ($import): void {
            $row = $this->lock($import);

            if ($row->reserved_micro_usd === 0) {
                return;
            }

            $row->forceFill(['reserved_micro_usd' => 0, 'cost_micro_usd' => 0])->save();
            $import->refresh();
        });
    }

    /**
     * The row, read again and locked until the transaction ends, so what is decided is decided on
     * what is there now and not on what the caller read a while ago.
     */
    private function lock(PhotoImport $import): PhotoImport
    {
        return PhotoImport::query()->whereKey($import->getKey())->lockForUpdate()->firstOrFail();
    }

    private function spentInMonthOf(CarbonInterface $at, ?PhotoImport $except): int
    {
        $query = PhotoImport::query()->inMonth($at);

        if ($except !== null) {
            $query->whereKeyNot($except->getKey());
        }

        return (int) $query->sum(DB::raw('reserved_micro_usd + cost_micro_usd'));
    }
}
