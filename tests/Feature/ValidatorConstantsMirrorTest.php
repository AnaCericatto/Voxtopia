<?php

// The editor's validator keeps its own copy of two numbers, because the browser cannot read config/builds.php.
// This test fails if one side changes and the other does not.

use App\Enums\BuildSort;

it('uses the same value in validate.ts as in config/builds.php', function (string $constant, string $key) {
    $source = file_get_contents(dirname(__DIR__, 2).'/resources/js/lib/build/validate.ts');

    expect(preg_match("/const {$constant} = (\\d+);/", $source, $match))
        ->toBe(1, "{$constant} not found in validate.ts");

    expect((int) $match[1])->toBe(config()->integer($key));
})->with([
    'the data version' => ['BUILD_DATA_VERSION', 'builds.data_version'],
    'the most errors reported' => ['MAX_ERRORS', 'builds.max_errors'],
]);

// The same idea for the orders of the search page: the address says `sort=liked`, and the page has to know the same words.
it('has the same sorts in enums.ts as in the BuildSort enum', function () {
    $source = file_get_contents(dirname(__DIR__, 2).'/resources/js/types/enums.ts');

    expect(preg_match('/buildSort = \[([^\]]*)\] as const;/', $source, $list))->toBe(1, 'buildSorts not found in enums.ts');

    preg_match_all("/'([a-z]+)'/", $list[1], $words);

    expect($words[1])->toBe(array_map(fn (BuildSort $sort): string => $sort->value, BuildSort::cases()));
});
