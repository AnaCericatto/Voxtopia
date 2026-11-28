<?php

use App\Enums\BuildDataError;

// The editor reports the same error codes as the server (the shared vectors compare them).
// This test fails if a code is added or renamed on one side only.
it('mirrors the build data error codes in TypeScript', function () {
    $typescript = file_get_contents(__DIR__.'/../../resources/js/types/enums.ts');

    preg_match('/export const buildDataErrors = \[(.*?)\] as const/s', $typescript, $list);
    preg_match_all("/'([a-z_]+)'/", $list[1] ?? '', $codes);

    expect($codes[1])->toBe(array_map(
        fn (BuildDataError $case): string => $case->value,
        BuildDataError::cases(),
    ));
});
