<?php

namespace App\Support\Ai;

use App\Enums\PhotoProviderError;

/**
 * A provider that never looks at the photo. It always answers the same way, chosen by its scenario, so
 * everything built on top of the provider (quota, budget, upload, the job, the screen) can be developed
 * and tested with no API key, no network and no cost.
 *
 * It is not a safe thing to run for real users: everyone would "import" the same house. The factory
 * refuses it in production unless that is allowed on purpose.
 */
final class FakePhotoToPlanProvider implements PhotoToPlanProvider
{
    /** Fixed, so tests of the budget can count on the numbers. */
    public const INPUT_TOKENS = 1_200;

    public const OUTPUT_TOKENS = 300;

    public function __construct(private readonly FakePhotoScenario $scenario = FakePhotoScenario::House) {}

    public function planFrom(PhotoInput $photo): PhotoPlanResult
    {
        return match ($this->scenario) {
            FakePhotoScenario::House => $this->result(self::house()),
            FakePhotoScenario::InvalidPlan => $this->result(self::houseWithBoxOutsideTheGrid()),
            FakePhotoScenario::Unavailable => throw new PhotoProviderException(PhotoProviderError::Unavailable, 'The fake provider is set to be unavailable.'),
            FakePhotoScenario::Timeout => throw new PhotoProviderException(PhotoProviderError::Timeout, 'The fake provider is set to time out.'),
            FakePhotoScenario::Refused => throw new PhotoProviderException(PhotoProviderError::Refused, 'The fake provider is set to refuse the photo.'),
        };
    }

    /**
     * A small house on a lawn: grass, sand walls, a brick roof, a door and two windows. The colors are
     * exactly the official ones, so the matcher gives Leaf, Sand, Brick, Soil and Sky.
     *
     * @return array{version: int, size: array{w: int, h: int, d: int}, palette: list<string>, boxes: list<array{int, int, int, int, int, int, int}>}
     */
    public static function house(): array
    {
        return [
            'version' => 1,
            'size' => ['w' => 16, 'h' => 10, 'd' => 12],
            'palette' => ['#5DB04A', '#E6D3A3', '#A4472F', '#6E4B33', '#8FD0F5'],
            'boxes' => [
                [0, 0, 0, 16, 1, 12, 0],  // lawn
                [3, 1, 3, 10, 4, 6, 1],   // walls
                [2, 5, 2, 12, 1, 8, 2],   // roof, lower layer
                [4, 6, 4, 8, 1, 4, 2],    // roof, upper layer
                [8, 1, 8, 2, 3, 1, 3],    // door, in the front wall
                [5, 3, 8, 2, 1, 1, 4],    // left window
                [11, 3, 8, 2, 1, 1, 4],   // right window
            ],
        ];
    }

    /**
     * The house with its lawn moved so that it ends past the grid: a plan the validator must refuse.
     *
     * @return array{version: int, size: array{w: int, h: int, d: int}, palette: list<string>, boxes: list<array{int, int, int, int, int, int, int}>}
     */
    public static function houseWithBoxOutsideTheGrid(): array
    {
        $plan = self::house();
        $plan['boxes'][0] = [8, 0, 0, 16, 1, 12, 0];

        return $plan;
    }

    private function result(mixed $plan): PhotoPlanResult
    {
        return new PhotoPlanResult($plan, self::INPUT_TOKENS, self::OUTPUT_TOKENS);
    }
}
