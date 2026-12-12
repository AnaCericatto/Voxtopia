<?php

namespace Database\Seeders;

use App\Models\Game;
use Illuminate\Database\Seeder;

class GameSeeder extends Seeder
{
    /**
     * The games a build can be for, slug => name. A build with no game is "general".
     * To add a game, add a line here and run the seeder again (it is safe to run twice).
     *
     * @var array<string, string>
     */
    public const GAMES = [
        'minecraft' => 'Minecraft',
        'pokopia' => 'Pokopia',
    ];

    public function run(): void
    {
        foreach (self::GAMES as $slug => $name) {
            Game::query()->updateOrCreate(['slug' => $slug], ['name' => $name]);
        }
    }
}
