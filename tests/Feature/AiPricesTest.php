<?php

use App\Support\Ai\AiPrices;

it('prices a call from the tokens it used', function () {
    // $3 per million in, $15 per million out
    $prices = new AiPrices(3_000_000, 15_000_000, 4_000, 4_096);

    // 1,000 in = 3,000 micro-dollars, 500 out = 7,500
    expect($prices->cost(1_000, 500))->toBe(10_500)
        ->and($prices->cost(0, 0))->toBe(0);
});

it('rounds a price up to a whole micro-dollar, never down to nothing', function () {
    $prices = new AiPrices(1, 1, 10, 10);

    // One token at one micro-dollar per million is a millionth of a micro-dollar: it still costs 1.
    expect($prices->cost(1, 0))->toBe(1)
        ->and($prices->cost(0, 1))->toBe(1)
        ->and($prices->cost(1_000_000, 0))->toBe(1)
        ->and($prices->cost(1_000_001, 0))->toBe(2);
});

it('gives the cost of reading and writing the most that is allowed as the worst case', function () {
    $prices = new AiPrices(3_000_000, 15_000_000, 4_000, 4_096);

    // 4,000 x 3 + 4,096 x 15
    expect($prices->worstCase())->toBe(12_000 + 61_440)
        ->and($prices->worstCase())->toBe($prices->cost(4_000, 4_096));
});

it('never gives a call a negative number of tokens', function (int $in, int $out) {
    (new AiPrices(1, 1, 1, 1))->cost($in, $out);
})->with([[-1, 0], [0, -1]])->throws(InvalidArgumentException::class);

it('reads the prices and limits from the config', function () {
    aiTestLimits();

    $prices = AiPrices::fromConfig();

    expect($prices->worstCase())->toBe(AI_WORST_CASE);
});
