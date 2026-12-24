<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Photo to build
    |--------------------------------------------------------------------------
    |
    | Off by default: nothing about the photo import is reachable until this is true.
    | Money is always whole micro-dollars (1 USD = 1,000,000), never a float.
    */

    'enabled' => env('AI_ENABLED', false),

    // Which adapter turns a photo into a plan: "fake" (no network, no cost) or "claude".
    'provider' => env('AI_PROVIDER', 'fake'),

    // The fake gives everyone the same answer, so it is refused in production unless this is
    // set on purpose (for a demo, say).
    'allow_fake_in_production' => env('AI_ALLOW_FAKE_IN_PRODUCTION', false),

    'fake' => [
        // What the fake provider does: house, invalid_plan, unavailable, timeout or refused.
        'scenario' => env('AI_FAKE_SCENARIO', 'house'),
    ],

    'quota' => [
        // Accepted photos per user per calendar month.
        'photos_per_month' => 3,
    ],

    'budget' => [
        // The most all users together may spend in a calendar month: $5.
        'monthly_micro_usd' => 5_000_000,
    ],

    'limits' => [
        // A hard ceiling on what the model may read and write, for one photo. They also set the worst
        // case the budget reserves before a call. A plan of 200 boxes is a few thousand tokens, and a
        // photo shrunk to 1024 px plus the instructions is about a thousand or two; tune both when the
        // Claude adapter exists.
        'max_input_tokens' => 4000,
        'max_output_tokens' => 4096,
    ],

    'photo' => [
        'disk' => env('AI_PHOTO_DISK', 'photo-imports'),
        'max_kilobytes' => 6144,
        'max_pixels' => 25_000_000,
        'min_edge' => 64,
        'max_edge' => 1024,
        'jpeg_quality' => 85,
    ],

    // Micro-dollars per million tokens (so $3 per million is 3,000,000).
    // PLACEHOLDERS: check them against the provider's pricing page when the Claude adapter is added,
    // and again whenever the model changes. The budget is only as true as these two numbers.
    'prices' => [
        'input_micro_usd_per_million' => 3_000_000,
        'output_micro_usd_per_million' => 15_000_000,
    ],

    // The Claude adapter's model name is added with that adapter.
];
