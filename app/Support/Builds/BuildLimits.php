<?php

namespace App\Support\Builds;

/**
 * The limits of a build (config/builds.php) as typed numbers, so the code never reads
 * `config()` keys by hand. Build one with `fromConfig()` at the moment you need it: it
 * is not kept, so a changed config is picked up.
 */
final readonly class BuildLimits
{
    public function __construct(
        public int $width,
        public int $height,
        public int $depth,
        public int $blocks,
        public int $palette,
        public int $steps,
        public int $buildsPerUser,
        public int $title,
        public int $stepTitle,
        public int $stepNote,
        public int $requestBytes,
        /** A failed save reports at most this many problems. */
        public int $maxErrors,
    ) {}

    public static function fromConfig(): self
    {
        return new self(
            width: config()->integer('builds.limits.width'),
            height: config()->integer('builds.limits.height'),
            depth: config()->integer('builds.limits.depth'),
            blocks: config()->integer('builds.limits.blocks'),
            palette: config()->integer('builds.limits.palette'),
            steps: config()->integer('builds.limits.steps'),
            buildsPerUser: config()->integer('builds.limits.builds_per_user'),
            title: config()->integer('builds.limits.title'),
            stepTitle: config()->integer('builds.limits.step_title'),
            stepNote: config()->integer('builds.limits.step_note'),
            requestBytes: config()->integer('builds.limits.request_bytes'),
            maxErrors: config()->integer('builds.max_errors'),
        );
    }
}
