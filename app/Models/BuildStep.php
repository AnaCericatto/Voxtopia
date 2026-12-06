<?php

namespace App\Models;

use Database\Factories\BuildStepFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property string $build_id
 * @property int $position
 * @property string $title
 * @property string|null $note
 */
#[Fillable(['position', 'title', 'note'])]
class BuildStep extends Model
{
    /** @use HasFactory<BuildStepFactory> */
    use HasFactory, HasUlids;

    public $timestamps = false;

    /** @return BelongsTo<Build, $this> */
    public function build(): BelongsTo
    {
        return $this->belongsTo(Build::class);
    }
}
