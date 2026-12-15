<?php

use App\Models\Game;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

// --- who can see it, and what ---

it('is open to guests and lists the public builds', function () {
    searchBuild(['title' => 'Open']);
    searchBuild(['title' => 'Link only', 'visibility' => 'unlisted']);
    searchBuild(['title' => 'Mine', 'visibility' => 'private']);

    $this->get(route('explore'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('explore')
            ->has('builds.data', 1)
            ->where('builds.data.0.title', 'Open'));
});

it('does not show a signed-in person their own private builds either', function () {
    $owner = User::factory()->create();
    searchBuild(['title' => 'Mine', 'visibility' => 'private'], owner: $owner);

    $this->actingAs($owner)->get(route('explore'))
        ->assertInertia(fn (Assert $page) => $page->has('builds.data', 0));
});

it('gives each card the author, the game and the tags, and nothing private', function () {
    $game = Game::factory()->create(['name' => 'Minecraft', 'slug' => 'minecraft']);
    $ana = User::factory()->create(['username' => 'ana_b', 'name' => 'Ana', 'email' => 'secret@example.com']);
    searchBuild(['title' => 'Tower', 'game_id' => $game->id], ['castle'], $ana);

    $response = $this->get(route('explore'));

    $response->assertInertia(fn (Assert $page) => $page
        ->where('builds.data.0.author', ['name' => 'Ana', 'username' => 'ana_b'])
        ->where('builds.data.0.game', ['name' => 'Minecraft', 'slug' => 'minecraft'])
        ->where('builds.data.0.tags.0.slug', 'castle')
        ->missing('builds.data.0.data')
        ->missing('builds.data.0.user_id')
        ->missing('builds.data.0.visibility')
        ->missing('builds.data.0.author.email'));

    expect($response->getContent())->not->toContain('secret@example.com');
});

it('sends the games for the filter', function () {
    Game::factory()->create(['name' => 'Minecraft', 'slug' => 'minecraft']);
    Game::factory()->create(['name' => 'Pokopia', 'slug' => 'pokopia']);

    $this->get(route('explore'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('games', 2)
            ->where('games.0.name', 'Minecraft'));
});

it('is kept out of search engines', function () {
    $this->get(route('explore'))->assertHeader('X-Robots-Tag', 'noindex, nofollow');
});

it('limits how often a visitor can open it', function () {
    foreach (range(1, 60) as $ignored) {
        $this->get(route('explore'));
    }

    $this->get(route('explore'))->assertTooManyRequests();
});

// --- the filters in the address ---

it('narrows the builds by what the address says', function () {
    $game = Game::factory()->create(['slug' => 'minecraft']);
    $ana = User::factory()->create(['username' => 'ana_b']);
    searchBuild(['title' => 'Big castle', 'game_id' => $game->id], ['castle'], $ana);
    searchBuild(['title' => 'Big farm', 'game_id' => $game->id], ['farm'], $ana);
    searchBuild(['title' => 'Big castle'], ['castle']);

    $this->get(route('explore', ['q' => 'big', 'game' => 'minecraft', 'tags' => ['castle'], 'author' => 'ana_b']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('builds.data', 1)
            ->where('builds.data.0.title', 'Big castle')
            ->where('builds.data.0.author.username', 'ana_b'));
});

it('sends back what it understood, so the page shows what is applied', function () {
    $this->get(route('explore', ['q' => '  Castle  ', 'tags' => ['Pixel Art', 'pixel-art'], 'game' => 'Minecraft', 'sort' => 'liked']))
        ->assertInertia(fn (Assert $page) => $page->where('filters', [
            'q' => 'Castle',
            'author' => '',
            'tags' => ['pixel-art'],
            'game' => 'minecraft',
            'sort' => 'liked',
        ]));
});

it('sends empty filters when the address has none', function () {
    $this->get(route('explore'))
        ->assertInertia(fn (Assert $page) => $page->where('filters', [
            'q' => '',
            'author' => '',
            'tags' => [],
            'game' => '',
            'sort' => 'newest',
        ]));
});

it('opens with nonsense in the address, as if it were not there', function (array $query) {
    searchBuild(['title' => 'Open']);

    $this->get(route('explore', $query))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('builds.data', 1)
            ->where('filters.sort', 'newest'));
})->with([
    'a sort that does not exist' => [['sort' => 'oops']],
    'a list where text goes' => [['q' => ['a', 'b'], 'author' => ['x']]],
    'empty tags' => [['tags' => '']],
    'a game that is only symbols' => [['game' => '!!!']],
    'a page that is not a number' => [['page' => 'abc']],
    'a page that is below one' => [['page' => '-3']],
]);

it('gives an empty page for a page beyond the last one', function () {
    searchBuild();

    $this->get(route('explore', ['page' => 99]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->has('builds.data', 0));
});

// --- pages ---

it('gives 24 builds a page and the numbers for the page links', function () {
    foreach (range(1, 25) as $number) {
        searchBuild(['title' => "Build {$number}", 'created_at' => now()->subMinutes(30 - $number)]);
    }

    $this->get(route('explore'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('builds.data', 24)
            ->where('builds.meta.total', 25)
            ->where('builds.meta.current_page', 1)
            ->where('builds.meta.last_page', 2));

    $this->get(route('explore', ['page' => 2]))
        ->assertInertia(fn (Assert $page) => $page
            ->has('builds.data', 1)
            ->where('builds.data.0.title', 'Build 1')
            ->where('builds.meta.current_page', 2));
});
