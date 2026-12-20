<?php

use App\Enums\PhotoPlanError;
use App\Support\Builds\BuildDataValidator;
use App\Support\PhotoPlans\InvalidPhotoPlan;
use App\Support\PhotoPlans\PhotoPlanExpander;

it('makes one block for every cell of a box', function () {
    $data = PhotoPlanExpander::fromConfig()->expand(
        photoPlan([[1, 0, 2, 2, 1, 2, 0]]),
        fakePieceIds(3),
    );

    expect($data['version'])->toBe(1)
        ->and($data['size'])->toBe(['w' => 8, 'h' => 6, 'd' => 8])
        ->and($data['palette'])->toBe([fakePieceIds(3)[0]])
        ->and(expandedCells($data))->toBe(['1,0,2=0', '2,0,2=0', '1,0,3=0', '2,0,3=0']);
});

it('puts every block in step 0, not rotated', function () {
    $data = PhotoPlanExpander::fromConfig()->expand(photoPlan([[0, 0, 0, 3, 2, 3, 1]]), fakePieceIds(3));

    foreach ($data['blocks'] as $block) {
        expect([$block[4], $block[5]])->toBe([0, 0]);
    }
});

it('lets a later box overwrite an earlier one', function () {
    $data = PhotoPlanExpander::fromConfig()->expand(
        photoPlan([[0, 0, 0, 3, 1, 1, 0], [1, 0, 0, 1, 1, 1, 1]]),
        fakePieceIds(3),
    );

    // x 0 and 2 keep the first color, x 1 has the second one
    expect($data['palette'])->toBe([fakePieceIds(3)[0], fakePieceIds(3)[1]])
        ->and(expandedCells($data))->toBe(['0,0,0=0', '1,0,0=1', '2,0,0=0']);
});

it('gives the same block count when boxes overlap as when they do not', function () {
    $data = PhotoPlanExpander::fromConfig()->expand(
        photoPlan([[0, 0, 0, 4, 1, 4, 0], [2, 0, 2, 4, 1, 4, 1]]),
        fakePieceIds(3),
    );

    // 16 + 16 cells, 4 of them in both
    expect($data['blocks'])->toHaveCount(28);
});

it('leaves out a color that later boxes painted over completely', function () {
    $data = PhotoPlanExpander::fromConfig()->expand(
        photoPlan([[0, 0, 0, 2, 1, 2, 0], [0, 0, 0, 2, 1, 2, 2]]),
        fakePieceIds(3),
    );

    expect($data['palette'])->toBe([fakePieceIds(3)[2]])
        ->and(array_unique(array_column($data['blocks'], 3)))->toBe([0]);
});

it('leaves out a color that no box uses', function () {
    $data = PhotoPlanExpander::fromConfig()->expand(photoPlan([[0, 0, 0, 1, 1, 1, 1]]), fakePieceIds(3));

    expect($data['palette'])->toBe([fakePieceIds(3)[1]]);
});

it('makes one palette entry when two colors are the same piece', function () {
    [$a, $b] = fakePieceIds(2);

    $data = PhotoPlanExpander::fromConfig()->expand(
        photoPlan([[0, 0, 0, 1, 1, 1, 0], [1, 0, 0, 1, 1, 1, 1], [2, 0, 0, 1, 1, 1, 2]]),
        [$a, $a, $b],
    );

    expect($data['palette'])->toBe([$a, $b])
        ->and(expandedCells($data))->toBe(['0,0,0=0', '1,0,0=0', '2,0,0=1']);
});

it('always gives the same blocks in the same order', function () {
    $plan = photoPlan([[3, 2, 1, 2, 2, 2, 0], [0, 0, 0, 2, 1, 5, 1], [4, 0, 4, 1, 1, 1, 2]]);

    $expander = PhotoPlanExpander::fromConfig();

    $first = $expander->expand($plan, fakePieceIds(3));

    expect($expander->expand($plan, fakePieceIds(3)))->toBe($first);

    // bottom layer first, then back to front, then left to right
    $cells = array_map(fn (array $b) => [$b[1], $b[2], $b[0]], $first['blocks']);
    $sorted = $cells;
    sort($sorted);

    expect($cells)->toBe($sorted);
});

it('makes build data that the build validator accepts', function () {
    $data = PhotoPlanExpander::fromConfig()->expand(
        photoPlan([[0, 0, 0, 8, 1, 8, 0], [1, 1, 1, 6, 4, 6, 1], [3, 5, 3, 2, 1, 2, 2]]),
        fakePieceIds(3),
    );

    expect(BuildDataValidator::fromConfig()->validate($data, 1))->toBe([]);
});

it('accepts a plan that fills exactly the block limit', function () {
    $data = PhotoPlanExpander::fromConfig()->expand(
        photoPlan([[0, 0, 0, 50, 20, 20, 0]], 64, 32, 64),
        fakePieceIds(3),
    );

    expect($data['blocks'])->toHaveCount(20_000)
        ->and(BuildDataValidator::fromConfig()->validate($data, 1))->toBe([]);
});

it('refuses a plan with one block more than the limit', function () {
    PhotoPlanExpander::fromConfig()->expand(
        photoPlan([[0, 0, 0, 50, 20, 20, 0], [0, 20, 0, 1, 1, 1, 1]], 64, 32, 64),
        fakePieceIds(3),
    );
})->throws(InvalidPhotoPlan::class, 'too_many_blocks');

it('refuses a box outside the grid instead of cutting it', function () {
    try {
        PhotoPlanExpander::fromConfig()->expand(photoPlan([[6, 0, 0, 4, 1, 1, 0]]), fakePieceIds(3));
        $this->fail('The plan should have been refused.');
    } catch (InvalidPhotoPlan $e) {
        expect($e->violations[0]->code)->toBe(PhotoPlanError::BoxOutOfBounds)
            ->and($e->violations[0]->index)->toBe(0);
    }
});

it('refuses a plan that breaks a rule', function (mixed $plan, PhotoPlanError $error) {
    try {
        PhotoPlanExpander::fromConfig()->expand($plan, fakePieceIds(3));
        $this->fail('The plan should have been refused.');
    } catch (InvalidPhotoPlan $e) {
        expect($e->violations[0]->code)->toBe($error);
    }
})->with([
    'a wrong version' => [[...photoPlan([[0, 0, 0, 1, 1, 1, 0]]), 'version' => 2], PhotoPlanError::VersionUnsupported],
    'a grid that is too big' => [photoPlan([[0, 0, 0, 1, 1, 1, 0]], w: 65), PhotoPlanError::SizeInvalid],
    'no boxes' => [photoPlan([]), PhotoPlanError::NoBoxes],
    'a color index that does not exist' => [photoPlan([[0, 0, 0, 1, 1, 1, 3]]), PhotoPlanError::PaletteIndexOutOfRange],
    'something that is not a plan' => ['hello', PhotoPlanError::PlanInvalid],
]);

it('needs one piece for each color of the plan', function () {
    PhotoPlanExpander::fromConfig()->expand(photoPlan([[0, 0, 0, 1, 1, 1, 0]]), fakePieceIds(2));
})->throws(InvalidArgumentException::class);

it('stops when its own result is not a valid build', function () {
    // Piece ids that are not ULIDs: the caller's mistake, found by the build validator.
    PhotoPlanExpander::fromConfig()->expand(photoPlan([[0, 0, 0, 1, 1, 1, 0]]), ['a', 'b', 'c']);
})->throws(UnexpectedValueException::class, 'palette_invalid');

it('writes the data version of the build config', function () {
    config(['builds.data_version' => 2]);

    $data = PhotoPlanExpander::fromConfig()->expand(photoPlan([[0, 0, 0, 1, 1, 1, 0]]), fakePieceIds(3));

    expect($data['version'])->toBe(2);
});
