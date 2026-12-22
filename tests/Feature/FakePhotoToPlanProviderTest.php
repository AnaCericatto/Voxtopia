<?php

use App\Enums\PhotoPlanError;
use App\Enums\PhotoProviderError;
use App\Models\Piece;
use App\Support\Ai\FakePhotoScenario;
use App\Support\Ai\FakePhotoToPlanProvider;
use App\Support\Ai\PhotoInput;
use App\Support\Ai\PhotoProviderException;
use App\Support\Builds\BuildDataValidator;
use App\Support\PhotoPlans\InvalidPhotoPlan;
use App\Support\PhotoPlans\PhotoPlanExpander;
use App\Support\PhotoPlans\PhotoPlanValidator;
use App\Support\PhotoPlans\PieceColorMatcher;
use Database\Seeders\OfficialPiecesSeeder;

it('gives a plan the validator accepts', function () {
    $result = (new FakePhotoToPlanProvider)->planFrom(fakePhoto());

    expect(PhotoPlanValidator::fromConfig()->validate($result->plan))->toBe([]);
});

it('gives a plan that becomes a valid build with the official pieces', function () {
    $this->seed(OfficialPiecesSeeder::class);

    $plan = (new FakePhotoToPlanProvider)->planFrom(fakePhoto())->plan;

    $pieceIds = PieceColorMatcher::fromOfficialPieces()->matchAll($plan['palette']);
    $data = PhotoPlanExpander::fromConfig()->expand($plan, $pieceIds);

    $names = Piece::whereIn('id', $data['palette'])->pluck('name', 'id');

    expect(array_map(fn (string $id) => $names[$id], $data['palette']))->toBe(['Leaf', 'Sand', 'Brick', 'Soil', 'Sky'])
        ->and(BuildDataValidator::fromConfig()->validate($data, 1))->toBe([]);
});

it('gives the same plan whatever the photo is', function () {
    $provider = new FakePhotoToPlanProvider;

    $first = $provider->planFrom(fakePhoto('one'));
    $second = $provider->planFrom(fakePhoto('something else entirely'));

    expect($second->plan)->toBe($first->plan);
});

it('reports fixed token counts so the budget has numbers to work with', function () {
    $result = (new FakePhotoToPlanProvider)->planFrom(fakePhoto());

    expect($result->inputTokens)->toBe(FakePhotoToPlanProvider::INPUT_TOKENS)
        ->and($result->outputTokens)->toBe(FakePhotoToPlanProvider::OUTPUT_TOKENS);
});

it('gives a plan that breaks a rule, to be refused by the validator', function () {
    $result = (new FakePhotoToPlanProvider(FakePhotoScenario::InvalidPlan))->planFrom(fakePhoto());

    // It is a normal result, with tokens spent: the provider did its job, the plan is just wrong.
    expect($result->inputTokens)->toBe(FakePhotoToPlanProvider::INPUT_TOKENS);

    try {
        PhotoPlanExpander::fromConfig()->expand($result->plan, fakePieceIds(5));
        $this->fail('The plan should have been refused.');
    } catch (InvalidPhotoPlan $e) {
        expect($e->violations[0]->code)->toBe(PhotoPlanError::BoxOutOfBounds)
            ->and($e->violations[0]->index)->toBe(0);
    }
});

it('fails the way its scenario says', function (FakePhotoScenario $scenario, PhotoProviderError $reason, bool $retryable) {
    try {
        (new FakePhotoToPlanProvider($scenario))->planFrom(fakePhoto());
        $this->fail('The provider should have failed.');
    } catch (PhotoProviderException $e) {
        expect($e->reason)->toBe($reason)
            ->and($e->reason->retryable())->toBe($retryable);
    }
})->with([
    'unavailable' => [FakePhotoScenario::Unavailable, PhotoProviderError::Unavailable, true],
    'timeout' => [FakePhotoScenario::Timeout, PhotoProviderError::Timeout, true],
    'refused' => [FakePhotoScenario::Refused, PhotoProviderError::Refused, false],
]);

it('has a scenario for the config name of every case', function () {
    expect(FakePhotoScenario::from('house'))->toBe(FakePhotoScenario::House)
        ->and(FakePhotoScenario::from('invalid_plan'))->toBe(FakePhotoScenario::InvalidPlan)
        ->and(FakePhotoScenario::from('unavailable'))->toBe(FakePhotoScenario::Unavailable)
        ->and(FakePhotoScenario::from('timeout'))->toBe(FakePhotoScenario::Timeout)
        ->and(FakePhotoScenario::from('refused'))->toBe(FakePhotoScenario::Refused);
});

it('refuses an empty photo or a type we do not accept', function (string $bytes, string $mime) {
    new PhotoInput($bytes, $mime);
})->with([
    'no bytes' => ['', 'image/jpeg'],
    'a gif' => ['data', 'image/gif'],
    'a pdf' => ['data', 'application/pdf'],
])->throws(InvalidArgumentException::class);

it('accepts the photo types we allow', function (string $mime) {
    expect((new PhotoInput('data', $mime))->mimeType)->toBe($mime);
})->with(['image/jpeg', 'image/png', 'image/webp']);
