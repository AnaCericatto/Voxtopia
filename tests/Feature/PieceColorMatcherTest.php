<?php

use App\Enums\PieceKind;
use App\Models\Piece;
use App\Support\Builds\BuildDataValidator;
use App\Support\PhotoPlans\PhotoPlanExpander;
use App\Support\PhotoPlans\PieceColorMatcher;
use Database\Seeders\OfficialPiecesSeeder;

/** A matcher over the 32 official colors, using the color name as the piece id so a failure reads well. */
function matcherByName(): PieceColorMatcher
{
    return new PieceColorMatcher(OfficialPiecesSeeder::COLORS);
}

it('gives each official color its own piece', function (string $name, string $hex) {
    expect(matcherByName()->match($hex))->toBe($name);
})->with(fn () => array_map(
    fn (string $hex, string $name): array => [$name, $hex],
    OfficialPiecesSeeder::COLORS,
    array_keys(OfficialPiecesSeeder::COLORS),
));

it('matches a color written in small letters', function () {
    expect(matcherByName()->match('#d8392f'))->toBe('Red');
});

it('picks the piece that looks closest', function (string $hex, string $piece) {
    expect(matcherByName()->match($hex))->toBe($piece);
})->with([
    'black' => ['#000000', 'Ink'],
    'white' => ['#FFFFFF', 'Snow'],
    'pure red' => ['#FF0000', 'Red'],
    'a mid gray' => ['#808080', 'Slate'],
    'sky blue' => ['#87CEEB', 'Sky'],
    'pink' => ['#FFC0CB', 'Rose'],
    'purple' => ['#800080', 'Plum'],
    'saddle brown' => ['#8B4513', 'Brick'],
    'a red that is not the official one' => ['#C0392B', 'Red'],
    'a light gray that is not the official one' => ['#ECF0F1', 'Snow'],
]);

it('always gives the same piece for the same color', function () {
    $matcher = matcherByName();

    expect($matcher->match('#123456'))->toBe($matcher->match('#123456'))
        ->and(matcherByName()->match('#123456'))->toBe($matcher->match('#123456'));
});

it('breaks a tie with the piece that comes first', function () {
    $matcher = new PieceColorMatcher(['first' => '#112233', 'second' => '#112233']);

    expect($matcher->match('#445566'))->toBe('first');
});

it('gives one piece for each color, in the same order', function () {
    expect(matcherByName()->matchAll(['#FF0000', '#000000', '#FF0000', '#FFFFFF']))
        ->toBe(['Red', 'Ink', 'Red', 'Snow'])
        ->and(matcherByName()->matchAll([]))->toBe([]);
});

it('refuses something that is not a color', function (string $color) {
    matcherByName()->match($color);
})->with(['a name' => 'red', 'no hash' => 'FF0000', 'short' => '#F00', 'alpha' => '#FF0000FF', 'not hex' => '#GG0000'])
    ->throws(InvalidArgumentException::class, 'Not a color');

it('needs at least one piece', function () {
    new PieceColorMatcher([]);
})->throws(InvalidArgumentException::class);

it('uses the saved official pieces', function () {
    $this->seed(OfficialPiecesSeeder::class);

    // A user piece in the same color must never be chosen: only official pieces are candidates.
    Piece::factory()->create(['base_color' => '#FF0000', 'is_official' => false]);

    $matcher = PieceColorMatcher::fromOfficialPieces();
    $red = Piece::where('name', 'Red')->where('is_official', true)->firstOrFail();

    expect($matcher->match('#FF0000'))->toBe($red->id)
        ->and($matcher->match('#1B1F26'))->toBe(Piece::where('name', 'Ink')->where('is_official', true)->firstOrFail()->id);
});

it('only matches official cubes, not shapes or decor', function () {
    $this->seed(OfficialPiecesSeeder::class);

    // An official shape in exactly the color asked for: it must not win.
    $shape = Piece::factory()->create([
        'name' => 'Red Slope',
        'kind' => PieceKind::Shape,
        'is_official' => true,
        'base_color' => '#FF0000',
    ]);

    $matched = PieceColorMatcher::fromOfficialPieces()->match('#FF0000');

    expect($matched)->not->toBe($shape->id)
        ->and(Piece::findOrFail($matched)->kind)->toBe(PieceKind::Cube);
});

it('turns a photo plan into a valid build with the official pieces', function () {
    $this->seed(OfficialPiecesSeeder::class);

    $plan = photoPlan(
        [[0, 0, 0, 8, 1, 8, 2], [1, 1, 1, 6, 3, 6, 1], [3, 4, 3, 2, 1, 2, 0]],
        palette: ['#C0392B', '#ECF0F1', '#7F8C8D'],
    );

    $pieceIds = PieceColorMatcher::fromOfficialPieces()->matchAll($plan['palette']);
    $data = PhotoPlanExpander::fromConfig()->expand($plan, $pieceIds);

    $names = Piece::whereIn('id', $data['palette'])->pluck('name', 'id');

    expect(array_map(fn (string $id) => $names[$id], $data['palette']))->toBe(['Red', 'Snow', 'Slate'])
        ->and(BuildDataValidator::fromConfig()->validate($data, 1))->toBe([]);
});
