<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Database\Factories\GameFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A game a build can be made for. Games are rows, not an enum, because the list grows. For now only
 * the seeder (GameSeeder) adds them, so nothing a user sends ever reaches this model.
 *
 * @property string $id
 * @property string $name
 * @property string $slug
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['name', 'slug'])]
class Game extends Model
{
    /** @use HasFactory<GameFactory> */
    use HasFactory, HasUlids;

    /** @return HasMany<Build, $this> */
    public function builds(): HasMany
    {
        return $this->hasMany(Build::class);
    }
}
