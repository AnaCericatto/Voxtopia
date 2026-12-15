<?php

use App\Enums\BuildSort;
use App\Models\Game;
use App\Models\User;
use App\Queries\BuildSearch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

// --- what can be found at all ---

it('finds only public builds that are not deleted', function () {
    searchBuild(['title' => 'Open']);
    searchBuild(['title' => 'Link only', 'visibility' => 'unlisted']);
    searchBuild(['title' => 'Mine', 'visibility' => 'private']);
    searchBuild(['title' => 'Gone'])->delete();

    expect(foundTitles(new BuildSearch))->toBe(['Open']);
});

it('does not load the data of the builds', function () {
    searchBuild();

    $attributes = (new BuildSearch)->paginate()->first()?->getAttributes() ?? [];

    expect($attributes)->not->toHaveKey('data')
        ->and($attributes)->toHaveKeys(['id', 'title', 'block_count', 'likes_count']);
});

it('brings the author, the game and the tags with the page, in a fixed number of queries', function () {
    $game = Game::factory()->create();
    $queries = function (): int {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $page = (new BuildSearch)->paginate();

        foreach ($page as $build) {
            expect($build->relationLoaded('owner') && $build->relationLoaded('game') && $build->relationLoaded('tags'))->toBeTrue();
        }

        return count(DB::getQueryLog());
    };

    searchBuild(['game_id' => $game->id], ['castle']);
    searchBuild(['game_id' => $game->id], ['castle']);
    $few = $queries();

    foreach (range(1, 10) as $_) {
        searchBuild(['game_id' => $game->id], ['castle']);
    }

    expect($queries())->toBe($few);
});

// --- the words of the title ---

it('finds a word inside a title, in any capitals', function () {
    searchBuild(['title' => 'Castle of Sand']);
    searchBuild(['title' => 'Farm']);

    expect(foundTitles(new BuildSearch(q: 'CASTLE')))->toBe(['Castle of Sand'])
        ->and(foundTitles(new BuildSearch(q: 'astl')))->toBe(['Castle of Sand']);
});

it('needs every word, in any order', function () {
    searchBuild(['title' => 'Red castle', 'created_at' => now()->subDays(3)]);
    searchBuild(['title' => 'Blue castle', 'created_at' => now()->subDays(2)]);
    searchBuild(['title' => 'Red house', 'created_at' => now()->subDay()]);

    expect(foundTitles(new BuildSearch(q: 'castle red')))->toBe(['Red castle'])
        ->and(foundTitles(new BuildSearch(q: 'castle')))->toBe(['Blue castle', 'Red castle']);
});

it('treats % and _ and \\ as the characters they are, not as wildcards', function () {
    searchBuild(['title' => '100% sure']);
    searchBuild(['title' => 'a_b']);
    searchBuild(['title' => 'axb']);
    searchBuild(['title' => 'C:\\dir']);
    searchBuild(['title' => 'Plain']);

    expect(foundTitles(new BuildSearch(q: '%')))->toBe(['100% sure'])
        ->and(foundTitles(new BuildSearch(q: 'a_b')))->toBe(['a_b'])
        ->and(foundTitles(new BuildSearch(q: '\\')))->toBe(['C:\\dir']);
});

it('ignores a title box with nothing in it', function (string $q) {
    searchBuild(['title' => 'One']);
    searchBuild(['title' => 'Two']);

    expect(foundTitles(new BuildSearch(q: $q)))->toHaveCount(2);
})->with(['empty' => '', 'only spaces' => '    ']);

it('only looks at the first words', function () {
    searchBuild(['title' => 'a b c d e f']);

    // The sixth word does not match anything, and it is not looked at.
    expect(foundTitles(new BuildSearch(q: 'a b c d e zzz')))->toBe(['a b c d e f'])
        ->and(foundTitles(new BuildSearch(q: 'a b c d zzz')))->toBe([]);
});

// --- the author ---

it('finds the builds of one author by username, whatever the capitals', function () {
    $ana = User::factory()->create(['username' => 'ana_b']);
    searchBuild(['title' => 'Hers'], owner: $ana);
    searchBuild(['title' => 'Someone else']);

    expect(foundTitles(new BuildSearch(author: ' Ana_B ')))->toBe(['Hers']);
});

it('needs the whole username, not a part of it', function () {
    searchBuild(['title' => 'Hers'], owner: User::factory()->create(['username' => 'ana_b']));

    expect(foundTitles(new BuildSearch(author: 'ana')))->toBe([]);
});

it('gives an empty page for an author that does not exist', function () {
    searchBuild();

    expect(foundTitles(new BuildSearch(author: 'nobody_here')))->toBe([]);
});

// --- the game ---

it('finds the builds of one game by its slug', function () {
    $minecraft = Game::factory()->create(['name' => 'Minecraft', 'slug' => 'minecraft']);
    $pokopia = Game::factory()->create(['name' => 'Pokopia', 'slug' => 'pokopia']);
    searchBuild(['title' => 'Cube house', 'game_id' => $minecraft->id]);
    searchBuild(['title' => 'Town', 'game_id' => $pokopia->id]);
    searchBuild(['title' => 'General one']);

    expect(foundTitles(new BuildSearch(game: 'minecraft')))->toBe(['Cube house']);
});

it('gives an empty page for a game that does not exist', function () {
    searchBuild();

    expect(foundTitles(new BuildSearch(game: 'no-such-game')))->toBe([]);
});

// --- the tags ---

it('finds the builds that have a tag', function () {
    searchBuild(['title' => 'With'], ['castle', 'pixel-art']);
    searchBuild(['title' => 'Without'], ['farm']);
    searchBuild(['title' => 'Untagged']);

    expect(foundTitles(new BuildSearch(tags: ['castle'])))->toBe(['With']);
});

it('needs every tag that was asked for', function () {
    searchBuild(['title' => 'Both', 'created_at' => now()->subDay()], ['castle', 'pixel-art']);
    searchBuild(['title' => 'Only one'], ['castle']);

    expect(foundTitles(new BuildSearch(tags: ['castle', 'pixel-art'])))->toBe(['Both'])
        ->and(foundTitles(new BuildSearch(tags: ['pixel-art', 'castle'])))->toBe(['Both']);
});

it('counts a tag that was asked for twice only once', function () {
    searchBuild(['title' => 'With'], ['castle']);

    expect(foundTitles(new BuildSearch(tags: ['castle', 'castle'])))->toBe(['With']);
});

it('gives an empty page for a tag nobody uses', function () {
    searchBuild([], ['castle']);

    expect(foundTitles(new BuildSearch(tags: ['castle', 'no-such-tag'])))->toBe([]);
});

// --- all of them together ---

it('uses every filter at once', function () {
    $game = Game::factory()->create(['slug' => 'minecraft']);
    $ana = User::factory()->create(['username' => 'ana_b']);

    searchBuild(['title' => 'Big castle', 'game_id' => $game->id], ['castle'], $ana);
    searchBuild(['title' => 'Big farm', 'game_id' => $game->id], ['castle'], $ana);
    searchBuild(['title' => 'Big castle', 'game_id' => $game->id], ['castle']);
    searchBuild(['title' => 'Big castle'], ['castle'], $ana);

    $found = new BuildSearch(q: 'big castle', author: 'ana_b', tags: ['castle'], game: 'minecraft');

    expect(foundTitles($found))->toBe(['Big castle']);
});

// --- the order ---

it('puts the newest first by default', function () {
    searchBuild(['title' => 'Old', 'created_at' => now()->subDays(2)]);
    searchBuild(['title' => 'New', 'created_at' => now()->subDay()]);

    expect(foundTitles(new BuildSearch))->toBe(['New', 'Old']);
});

it('orders by likes, and by newest among equal likes', function () {
    searchBuild(['title' => 'Few', 'likes_count' => 1, 'created_at' => now()->subDays(3)]);
    searchBuild(['title' => 'Most', 'likes_count' => 9, 'created_at' => now()->subDays(2)]);
    searchBuild(['title' => 'Few but newer', 'likes_count' => 1, 'created_at' => now()->subDay()]);

    expect(foundTitles(new BuildSearch(sort: BuildSort::Liked)))->toBe(['Most', 'Few but newer', 'Few']);
});

it('orders by blocks, and by newest among equal sizes', function () {
    searchBuild(['title' => 'Small', 'block_count' => 3, 'created_at' => now()->subDays(3)]);
    searchBuild(['title' => 'Big', 'block_count' => 90, 'created_at' => now()->subDays(2)]);
    searchBuild(['title' => 'Small but newer', 'block_count' => 3, 'created_at' => now()->subDay()]);

    expect(foundTitles(new BuildSearch(sort: BuildSort::Blocks)))->toBe(['Big', 'Small but newer', 'Small']);
});

it('keeps builds made at the same moment in the same order every time', function () {
    $moment = now()->subDay();
    $first = searchBuild(['title' => 'First', 'created_at' => $moment]);
    $second = searchBuild(['title' => 'Second', 'created_at' => $moment]);

    // The later id comes first, whatever the sort.
    foreach (BuildSort::cases() as $sort) {
        expect(foundTitles(new BuildSearch(sort: $sort)))->toBe(['Second', 'First'], $sort->value);
    }

    expect($second->id > $first->id)->toBeTrue();
});

it('has the three orders the search page offers', function () {
    expect(array_map(fn (BuildSort $sort): string => $sort->value, BuildSort::cases()))->toBe(['newest', 'liked', 'blocks']);
});

// --- pages ---

it('gives 24 builds a page and says how many there are in all', function () {
    foreach (range(1, 25) as $number) {
        searchBuild(['title' => "Build {$number}", 'created_at' => now()->subMinutes(30 - $number)]);
    }

    $first = (new BuildSearch)->paginate();
    $second = (new BuildSearch)->paginate(page: 2);

    expect($first->count())->toBe(24)
        ->and($first->total())->toBe(25)
        ->and($first->hasMorePages())->toBeTrue()
        ->and($second->count())->toBe(1)
        ->and($second->first()?->title)->toBe('Build 1');
});

// --- the indexes ---

it('has an index for each order, only for public builds that are not deleted', function () {
    $indexes = DB::table('pg_indexes')
        ->where('tablename', 'builds')
        ->whereIn('indexname', ['builds_public_newest_index', 'builds_public_liked_index', 'builds_public_blocks_index'])
        ->pluck('indexdef', 'indexname');

    expect($indexes)->toHaveCount(3);

    foreach ($indexes as $definition) {
        expect($definition)->toContain("'public'")->toContain('deleted_at IS NULL');
    }
});

// --- reading the address ---

it('reads the filters from the address', function () {
    $search = BuildSearch::fromRequest(Request::create('/explore', 'GET', [
        'q' => '  castle  ',
        'author' => 'Ana_B',
        'tags' => ['Pixel Art', 'castle'],
        'game' => 'Minecraft',
        'sort' => 'liked',
    ]));

    expect($search->q)->toBe('castle')
        ->and($search->author)->toBe('Ana_B')
        ->and($search->tags)->toBe(['pixel-art', 'castle'])
        ->and($search->game)->toBe('minecraft')
        ->and($search->sort)->toBe(BuildSort::Liked);
});

it('makes a search with nothing in it from an empty address', function () {
    $search = BuildSearch::fromRequest(Request::create('/explore'));

    expect($search->q)->toBeNull()
        ->and($search->author)->toBeNull()
        ->and($search->tags)->toBe([])
        ->and($search->game)->toBeNull()
        ->and($search->sort)->toBe(BuildSort::Newest);
});

it('drops what makes no sense in the address, and never fails', function (array $query, string $property, mixed $expected) {
    $search = BuildSearch::fromRequest(Request::create('/explore', 'GET', $query));

    expect($search->{$property})->toBe($expected);
})->with([
    'a sort that does not exist' => [['sort' => 'oops'], 'sort', BuildSort::Newest],
    'a sort that is a list' => [['sort' => ['liked']], 'sort', BuildSort::Newest],
    'a title that is a list' => [['q' => ['a']], 'q', null],
    'a title of spaces' => [['q' => '   '], 'q', null],
    'an author that is a list' => [['author' => ['a']], 'author', null],
    'a game that is only symbols' => [['game' => '!!!'], 'game', null],
    'a game that is a list' => [['game' => ['a']], 'game', null],
    'one tag as text' => [['tags' => 'Castle'], 'tags', ['castle']],
    'a tag that is only symbols' => [['tags' => ['!!!', 'castle']], 'tags', ['castle']],
    'tags that are the same tag' => [['tags' => ['Castle', 'castle ', 'CASTLE']], 'tags', ['castle']],
    'no tags' => [['tags' => ''], 'tags', []],
]);

it('cuts a title that is too long, and keeps no more than the most tags a build can have', function () {
    $search = BuildSearch::fromRequest(Request::create('/explore', 'GET', [
        'q' => str_repeat('a', 500),
        'author' => str_repeat('b', 500),
        'tags' => array_map(fn (int $number): string => "tag-{$number}", range(1, 20)),
    ]));

    expect(mb_strlen((string) $search->q))->toBe(BuildSearch::MAX_TEXT)
        ->and(mb_strlen((string) $search->author))->toBe(BuildSearch::MAX_USERNAME)
        ->and($search->tags)->toHaveCount(8);
});
