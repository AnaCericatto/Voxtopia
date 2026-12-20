<?php

use App\Enums\PhotoPlanError;
use App\Support\PhotoPlans\InvalidPhotoPlan;
use App\Support\PhotoPlans\PhotoPlanValidator;

// The Python service runs the same vectors, so the two validators cannot drift apart.
dataset('photo-plan vectors', function () {
    $file = json_decode(
        file_get_contents(__DIR__.'/../fixtures/photo-plan.json'),
        true,
        flags: JSON_THROW_ON_ERROR,
    );

    $cases = [];
    foreach ($file['cases'] as $case) {
        $cases[$case['name']] = [$case];
    }

    return $cases;
});

it('follows the shared vectors', function (array $case) {
    $violations = PhotoPlanValidator::fromConfig()->validate($case['data']);

    $actual = array_map(
        fn ($violation) => array_filter(
            ['code' => $violation->code->value, 'index' => $violation->index],
            fn ($value) => $value !== null,
        ),
        $violations,
    );

    expect($actual)->toEqual($case['expect'] === 'valid' ? [] : $case['expect']);
})->with('photo-plan vectors');

it('has a vector for every error code', function () {
    $file = json_decode(file_get_contents(__DIR__.'/../fixtures/photo-plan.json'), true, flags: JSON_THROW_ON_ERROR);

    $seen = [];
    foreach ($file['cases'] as $case) {
        foreach ($case['expect'] === 'valid' ? [] : $case['expect'] as $problem) {
            $seen[$problem['code']] = true;
        }
    }

    foreach (PhotoPlanError::cases() as $error) {
        expect($seen)->toHaveKey($error->value);
    }
});

it('refuses a whole number written with a decimal point', function (string $json, PhotoPlanError $error) {
    $plan = json_decode($json, true, flags: JSON_THROW_ON_ERROR);

    $violations = PhotoPlanValidator::fromConfig()->validate($plan);

    expect($violations[0]->code)->toBe($error);
})->with([
    'the version' => ['{"version":1.0,"size":{"w":4,"h":3,"d":4},"palette":["#c0392b"],"boxes":[[0,0,0,1,1,1,0]]}', PhotoPlanError::VersionUnsupported],
    'the size' => ['{"version":1,"size":{"w":4.0,"h":3,"d":4},"palette":["#c0392b"],"boxes":[[0,0,0,1,1,1,0]]}', PhotoPlanError::SizeInvalid],
    'a box' => ['{"version":1,"size":{"w":4,"h":3,"d":4},"palette":["#c0392b"],"boxes":[[0,0,0,1.0,1,1,0]]}', PhotoPlanError::BoxMalformed],
]);

it('reads the size limits from the build config', function () {
    config(['builds.limits.width' => 8]);

    $violations = PhotoPlanValidator::fromConfig()->validate(photoPlan([[0, 0, 0, 1, 1, 1, 0]], w: 9));

    expect($violations[0]->code)->toBe(PhotoPlanError::SizeInvalid);
});

it('reads the block limit from the build config', function () {
    config(['builds.limits.blocks' => 10]);

    $validator = PhotoPlanValidator::fromConfig();

    expect($validator->validate(photoPlan([[0, 0, 0, 2, 1, 5, 0]])))->toBe([])
        ->and($validator->validate(photoPlan([[0, 0, 0, 2, 1, 6, 0]]))[0]->code)->toBe(PhotoPlanError::TooManyBlocks);
});

it('reads the palette limit from the build config', function () {
    config(['builds.limits.palette' => 2]);

    $violations = PhotoPlanValidator::fromConfig()->validate(photoPlan([[0, 0, 0, 1, 1, 1, 0]]));

    expect($violations[0]->code)->toBe(PhotoPlanError::PaletteInvalid);
});

it('reports at most the number of problems the config allows', function () {
    config(['builds.max_errors' => 3]);

    $boxes = array_fill(0, 12, [99, 0, 0, 1, 1, 1, 0]); // all outside the grid

    $violations = PhotoPlanValidator::fromConfig()->validate(photoPlan($boxes));

    expect($violations)->toHaveCount(3)
        ->and($violations[2]->index)->toBe(2);
});

it('accepts 200 boxes and refuses 201', function () {
    $validator = PhotoPlanValidator::fromConfig();

    $boxes = fn (int $count) => array_fill(0, $count, [0, 0, 0, 1, 1, 1, 0]);

    expect($validator->validate(photoPlan($boxes(200))))->toBe([])
        ->and($validator->validate(photoPlan($boxes(201)))[0]->code)->toBe(PhotoPlanError::TooManyBoxes);
});

it('gives the plan as typed values when it is valid', function () {
    $plan = PhotoPlanValidator::fromConfig()->parse(photoPlan([[1, 2, 3, 2, 1, 1, 2]], w: 5, h: 4, d: 6));

    expect($plan->width)->toBe(5)
        ->and($plan->height)->toBe(4)
        ->and($plan->depth)->toBe(6)
        ->and($plan->palette)->toBe(['#c0392b', '#ecf0f1', '#7f8c8d'])
        ->and($plan->boxes)->toBe([[1, 2, 3, 2, 1, 1, 2]]);
});

it('refuses a plan that breaks a rule with every problem in the exception', function () {
    $plan = photoPlan([[9, 0, 0, 1, 1, 1, 0], [0, 0, 0, 1, 1, 1, 9]]);

    try {
        PhotoPlanValidator::fromConfig()->parse($plan);
        $this->fail('The plan should have been refused.');
    } catch (InvalidPhotoPlan $e) {
        expect(array_map(fn ($v) => [$v->code, $v->index], $e->violations))->toBe([
            [PhotoPlanError::BoxOutOfBounds, 0],
            [PhotoPlanError::PaletteIndexOutOfRange, 1],
        ])->and($e->getMessage())->toContain('box_out_of_bounds (box 0)');
    }
});

it('refuses a plan that is too big without painting the whole grid', function () {
    // 200 boxes, each as big as the grid: it must stop at the limit, not paint 26 million cells.
    $boxes = array_fill(0, 200, [0, 0, 0, 64, 32, 64, 0]);

    $started = hrtime(true);
    $violations = PhotoPlanValidator::fromConfig()->validate(photoPlan($boxes, 64, 32, 64));
    $milliseconds = (hrtime(true) - $started) / 1e6;

    expect($violations[0]->code)->toBe(PhotoPlanError::TooManyBlocks)
        ->and($milliseconds)->toBeLessThan(500);
});
