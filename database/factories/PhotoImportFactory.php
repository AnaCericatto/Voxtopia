<?php

namespace Database\Factories;

use App\Enums\PhotoImportStatus;
use App\Models\PhotoImport;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PhotoImport>
 */
class PhotoImportFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'status' => PhotoImportStatus::Queued,
            'provider' => 'fake',
        ];
    }

    public function processing(): static
    {
        return $this->state(fn () => ['status' => PhotoImportStatus::Processing]);
    }

    /** Finished, and it cost `$microUsd`. */
    public function done(int $microUsd = 0): static
    {
        return $this->state(fn () => ['status' => PhotoImportStatus::Done, 'cost_micro_usd' => $microUsd]);
    }

    /** Failed after the provider answered, so it cost `$microUsd` (0 for a failure before any spending). */
    public function failed(int $microUsd = 0): static
    {
        return $this->state(fn () => [
            'status' => PhotoImportStatus::Failed,
            'error_code' => 'plan_invalid',
            'cost_micro_usd' => $microUsd,
        ]);
    }

    public function blocked(): static
    {
        return $this->state(fn () => ['status' => PhotoImportStatus::Blocked, 'error_code' => 'budget_exceeded']);
    }

    /** A running job holding `$microUsd` of the budget. */
    public function reserving(int $microUsd): static
    {
        return $this->state(fn () => ['status' => PhotoImportStatus::Processing, 'reserved_micro_usd' => $microUsd]);
    }
}
