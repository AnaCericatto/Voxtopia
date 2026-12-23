<?php

use Illuminate\Database\QueryException;

/*
|--------------------------------------------------------------------------
| The database: SQLSTATE codes and a way to ask which rule refused a write.
|--------------------------------------------------------------------------
*/

// PostgreSQL error codes (SQLSTATE).
const DB_UNIQUE = '23505';
const DB_FOREIGN_KEY = '23503';
const DB_CHECK = '23514';
const DB_TOO_LONG = '22001';

/**
 * The SQLSTATE code of the database error the action causes, or null when it causes none. Testing
 * for "some QueryException" would also pass for a typo in a column name; this says which rule refused it.
 */
function databaseErrorOf(Closure $action): ?string
{
    try {
        $action();
    } catch (QueryException $exception) {
        return (string) $exception->getCode();
    }

    return null;
}
