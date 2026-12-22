<?php

namespace App\Support\Ai;

/**
 * What the fake provider does. One scenario for the good case and one for each way things go wrong,
 * so the code after the provider can be tested for all of them without an AI.
 */
enum FakePhotoScenario: string
{
    /** A valid plan: a small house. */
    case House = 'house';

    /** A plan that comes back but breaks a rule (a box outside the grid). */
    case InvalidPlan = 'invalid_plan';

    case Unavailable = 'unavailable';
    case Timeout = 'timeout';
    case Refused = 'refused';
}
