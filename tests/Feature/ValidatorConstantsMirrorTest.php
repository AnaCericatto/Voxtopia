<?php

// The editor's validator keeps its own copy of two numbers, because the browser cannot read config/builds.php.
// This test fails if one side changes and the other does not.
it('uses the same value in validate.ts as in config/builds.php', function (string $constant, string $key) {
    $source = file_get_contents(dirname(__DIR__, 2).'/resources/js/lib/build/validate.ts');

    expect(preg_match("/const {$constant} = (\\d+);/", $source, $match))
        ->toBe(1, "{$constant} not found in validate.ts");

    expect((int) $match[1])->toBe(config()->integer($key));
})->with([
    'the data version' => ['BUILD_DATA_VERSION', 'builds.data_version'],
    'the most errors reported' => ['MAX_ERRORS', 'builds.max_errors'],
]);
