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
        // A hard ceiling on what the model may write. A plan of 200 boxes is a few thousand tokens;
        // tune this when the Claude adapter exists.
        'max_output_tokens' => 4096,
    ],

    // The Claude adapter's model name and prices (per million tokens) are added with that adapter.
];
