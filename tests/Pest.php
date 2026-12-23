<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind different classes or traits.
|
*/

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Shared test helpers
|--------------------------------------------------------------------------
|
| Loaded once and the only place that loads helpers. A helper that lives inside a
| test file is global too, and two files that define the same name would stop the whole run with
| "cannot redeclare". Every helper lives in tests/Helpers/, one file for each area of the app, and
| they are all listed here. A new area is a new file in that folder and a new line below.
|
*/

require_once __DIR__.'/Helpers/builds.php';
require_once __DIR__.'/Helpers/search.php';
require_once __DIR__.'/Helpers/profiles.php';
require_once __DIR__.'/Helpers/account.php';
require_once __DIR__.'/Helpers/http.php';
require_once __DIR__.'/Helpers/database.php';
require_once __DIR__.'/Helpers/photo-import.php';
