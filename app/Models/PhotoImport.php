<?php

namespace App\Models;

use App\Enums\PhotoImportStatus;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Factories\PhotoImportFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Nothing is mass assignable: the columns are written by StartPhotoImport, AiBudget and the job,
 * never straight from a request.
 *
 * Money is `reserved_micro_usd` while the job runs and `cost_micro_usd` after it. The two are never
 * both above zero, so what an import takes out of the month's budget is always their sum.
 *
 * @property string $id
 * @property string $user_id
 * @property PhotoImportStatus $status
 * @property string $provider
 * @property string|null $build_id
 * @property string|null $error_code
 * @property int $input_tokens
 * @property int $output_tokens
 * @property int $reserved_micro_usd
 * @property int $cost_micro_usd
 * @property CarbonInterface|null $photo_deleted_at
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable([])]
class PhotoImport extends Model
{
    /** @use HasFactory<PhotoImportFactory> */
    use HasFactory, HasUlids;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => PhotoImportStatus::class,
            'input_tokens' => 'integer',
            'output_tokens' => 'integer',
            'reserved_micro_usd' => 'integer',
            'cost_micro_usd' => 'integer',
            'photo_deleted_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Build, $this> */
    public function build(): BelongsTo
    {
        return $this->belongsTo(Build::class);
    }

    /**
     * Imports made in the calendar month of `$at`, in the timezone of the app (UTC). The month of an
     * import is the month it was made, even if it finished after midnight on the last day.
     *
     * @param  Builder<PhotoImport>  $query
     */
    public function scopeInMonth(Builder $query, CarbonInterface $at): void
    {
        $start = CarbonImmutable::instance($at)->setTimezone(config()->string('app.timezone'))->startOfMonth();

        $query->where('created_at', '>=', $start)->where('created_at', '<', $start->addMonth());
    }

    /**
     * Imports that are still queued or running.
     *
     * @param  Builder<PhotoImport>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->whereIn('status', PhotoImportStatus::activeValues());
    }

    /**
     * The imports that use up one of the user's photos for the month: everything that was accepted
     * and not blocked, except a job that failed before it spent anything.
     *
     * @param  Builder<PhotoImport>  $query
     */
    public function scopeCountingTowardQuota(Builder $query): void
    {
        $query->where('status', '!=', PhotoImportStatus::Blocked->value)
            ->where(function (Builder $query): void {
                $query->where('status', '!=', PhotoImportStatus::Failed->value)
                    ->orWhere('cost_micro_usd', '>', 0);
            });
    }
}
