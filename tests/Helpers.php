<?php

/*
|--------------------------------------------------------------------------
| Shared test helpers
|--------------------------------------------------------------------------
|
| Loaded once from Pest.php, and the only place that loads helpers. A helper that lives inside a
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
