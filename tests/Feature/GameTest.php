<?php

use App\Models\Build;
use App\Models\Game;
use App\Models\User;
use Database\Seeders\GameSeeder;
use Inertia\Testing\AssertableInertia as Assert;

// --- the table ---

it('refuses a slug that is not lowercase words joined by hyphens', function (string $slug) {
    expect(databaseErrorOf(fn () => Game::factory()->create(['slug' => $slug])))->toBe(DB_CHECK);
})->with([
    'capital letter' => 'Minecraft',
    'space' => 'mine craft',
    'underscore' => 'mine_craft',
    'two hyphens in a row' => 'mine--craft',
    'starts with a hyphen' => '-minecraft',
    'ends with a hyphen' => 'minecraft-',
    'empty' => '',
]);

it('refuses two games with the same slug', function () {
    Game::factory()->create(['slug' => 'minecraft']);

    expect(databaseErrorOf(fn () => Game::factory()->create(['slug' => 'minecraft'])))->toBe(DB_UNIQUE);
});

it('keeps the builds of a deleted game, as general builds', function () {
    $game = Game::factory()->create();
    $build = Build::factory()->for(User::factory()->create(), 'owner')->create(['game_id' => $game->id]);

    $game->delete();

    expect($build->fresh()->game_id)->toBeNull();
});

it('accepts a slug of lowercase words joined by single hyphens', function (string $slug) {
    expect(databaseErrorOf(fn () => Game::factory()->create(['slug' => $slug])))->toBeNull();
})->with([
    'one word' => 'minecraft',
    'with a hyphen and a digit' => 'mine-craft-2',
    'only digits' => '2048',
]);

// --- the seeder ---

it('creates Minecraft and Pokopia', function () {
    $this->seed(GameSeeder::class);

    expect(Game::query()->pluck('name', 'slug')->all())->toBe(['minecraft' => 'Minecraft', 'pokopia' => 'Pokopia']);
});

it('is safe to run twice', function () {
    $this->seed(GameSeeder::class);
    $this->seed(GameSeeder::class);

    expect(Game::query()->count())->toBe(2);
});

it('runs with the rest of the seeders', function () {
    $this->seed();

    expect(Game::query()->count())->toBe(2);
});

// --- choosing a game when the build is made ---

it('makes a build for a game', function () {
    $game = Game::factory()->create();
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('builds.store'), newBuildPayload(['game_id' => $game->id]))->assertSessionHasNoErrors();

    expect($user->builds()->firstOrFail()->game_id)->toBe($game->id);
});

it('makes a general build when no game is chosen', function (array $extra) {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('builds.store'), newBuildPayload($extra))->assertSessionHasNoErrors();

    expect($user->builds()->firstOrFail()->game_id)->toBeNull();
})->with([
    'no field' => [[]],
    'empty field' => [['game_id' => '']],
]);

it('refuses a game that does not exist when the build is made', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->post(route('builds.store'), newBuildPayload(['game_id' => '01jzzzzzzzzzzzzzzzzzzzzzzz']))
        ->assertSessionHasErrors('game_id');

    expect($user->builds()->count())->toBe(0);
});

// --- changing it later ---

it('sends guests to the login page', function () {
    $build = Build::factory()->create();

    $this->patch(route('builds.game.update', $build), ['game_id' => null])->assertRedirect(route('login'));
});

it('answers 404 to another user and changes nothing', function () {
    [, , $build] = userWithSavedBuild();
    $game = Game::factory()->create();

    $this->actingAs(User::factory()->create())
        ->patch(route('builds.game.update', $build), ['game_id' => $game->id])
        ->assertNotFound();

    expect($build->fresh()->game_id)->toBeNull();
});

it('lets the owner choose a game and go back to general', function () {
    [$user, , $build] = userWithSavedBuild();
    $game = Game::factory()->create();

    $this->actingAs($user)->patch(route('builds.game.update', $build), ['game_id' => $game->id])->assertSessionHasNoErrors();
    expect($build->fresh()->game_id)->toBe($game->id);

    $this->actingAs($user)->patch(route('builds.game.update', $build), ['game_id' => null])->assertSessionHasNoErrors();
    expect($build->fresh()->game_id)->toBeNull();
});

it('refuses a game that does not exist', function () {
    [$user, , $build] = userWithSavedBuild();
    $game = Game::factory()->create();
    $build->forceFill(['game_id' => $game->id])->save();

    $this->actingAs($user)
        ->patch(route('builds.game.update', $build), ['game_id' => '01jzzzzzzzzzzzzzzzzzzzzzzz'])
        ->assertSessionHasErrors('game_id');

    expect($build->fresh()->game_id)->toBe($game->id);
});

it('needs the field to be sent, so a mistake is not taken as "general"', function () {
    [$user, , $build] = userWithSavedBuild();
    $game = Game::factory()->create();
    $build->forceFill(['game_id' => $game->id])->save();

    $this->actingAs($user)->patch(route('builds.game.update', $build), [])->assertSessionHasErrors('game_id');

    expect($build->fresh()->game_id)->toBe($game->id);
});

it('is not an edit: the version and the saved time stay as they are', function () {
    [$user, , $build] = userWithSavedBuild();
    $game = Game::factory()->create();
    $before = $build->fresh();

    $this->travel(1)->hour();

    $this->actingAs($user)->patch(route('builds.game.update', $build), ['game_id' => $game->id])->assertSessionHasNoErrors();

    $after = $build->fresh();

    expect($after->version)->toBe($before->version)
        ->and($after->updated_at)->toEqual($before->updated_at);
});

it('does not change the game by mass assignment through a save', function () {
    [$user, $piece, $build] = userWithSavedBuild();
    $game = Game::factory()->create();

    $this->actingAs($user)
        ->put(route('builds.update', $build), savePayload($piece, ['version' => $build->version, 'game_id' => $game->id]))
        ->assertSessionHasNoErrors();

    expect($build->fresh()->game_id)->toBeNull();
});

// --- copies ---

it('keeps the game of the original in a copy', function () {
    $game = Game::factory()->create();
    $source = sharedBuild(User::factory()->create(), 'public', allowCopy: true);
    $source->forceFill(['game_id' => $game->id])->save();
    $me = User::factory()->create();

    $this->actingAs($me)->post(route('builds.copy', $source));

    expect($me->builds()->firstOrFail()->game_id)->toBe($game->id);
});

// --- what the pages get ---

it('gives "My builds" the list of games and the game of each build', function () {
    $this->seed(GameSeeder::class);
    $user = User::factory()->create();
    Build::factory()->for($user, 'owner')->create(['game_id' => Game::query()->where('slug', 'minecraft')->value('id')]);

    $this->actingAs($user)
        ->get(route('builds.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('builds/index', false)
            ->has('games', 2)
            ->where('games.0.name', 'Minecraft')
            ->where('builds.0.game.slug', 'minecraft'));
});

it('gives "My builds" a null game for a general build', function () {
    $user = User::factory()->create();
    Build::factory()->for($user, 'owner')->create();

    $this->actingAs($user)
        ->get(route('builds.index'))
        ->assertInertia(fn (Assert $page) => $page->where('builds.0.game', null));
});

it('gives the editor the list of games and the chosen one', function () {
    $this->seed(GameSeeder::class);
    [$user, , $build] = userWithSavedBuild();
    $minecraft = Game::query()->where('slug', 'minecraft')->firstOrFail();
    $build->forceFill(['game_id' => $minecraft->id])->save();

    $this->actingAs($user)
        ->get(route('builds.edit', $build))
        ->assertInertia(fn (Assert $page) => $page
            ->component('builds/edit', false)
            ->has('games', 2)
            ->where('build.game_id', $minecraft->id));
});

it('shows the game in the viewer, also to a guest', function () {
    $this->seed(GameSeeder::class);
    $build = sharedBuild(User::factory()->create());
    $build->forceFill(['game_id' => Game::query()->where('slug', 'pokopia')->value('id')])->save();

    $this->get(route('builds.show', $build))
        ->assertInertia(fn (Assert $page) => $page
            ->where('build.game.name', 'Pokopia')
            ->where('build.game.slug', 'pokopia'));
});

it('shows no game for a general build in the viewer', function () {
    $build = sharedBuild(User::factory()->create());

    $this->get(route('builds.show', $build))->assertInertia(fn (Assert $page) => $page->where('build.game', null));
});
