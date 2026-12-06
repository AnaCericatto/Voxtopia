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
            width: (int) config('builds.limits.width'),
            height: (int) config('builds.limits.height'),
            depth: (int) config('builds.limits.depth'),
            blocks: (int) config('builds.limits.blocks'),
            palette: (int) config('builds.limits.palette'),
            steps: (int) config('builds.limits.steps'),
            buildsPerUser: (int) config('builds.limits.builds_per_user'),
            title: (int) config('builds.limits.title'),
            stepTitle: (int) config('builds.limits.step_title'),
            stepNote: (int) config('builds.limits.step_note'),
            requestBytes: (int) config('builds.limits.request_bytes'),
            maxErrors: (int) config('builds.max_errors'),
        );
    }
}
