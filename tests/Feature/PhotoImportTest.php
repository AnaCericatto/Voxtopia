<?php

use App\Enums\PhotoImportStatus;
use App\Models\Build;
use App\Models\PhotoImport;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

it('starts with nothing spent and no tokens', function () {
    $import = PhotoImport::factory()->create()->fresh();

    expect($import?->status)->toBe(PhotoImportStatus::Queued)
        ->and($import?->input_tokens)->toBe(0)
        ->and($import?->output_tokens)->toBe(0)
        ->and($import?->reserved_micro_usd)->toBe(0)
        ->and($import?->cost_micro_usd)->toBe(0)
        ->and($import?->build_id)->toBeNull()
        ->and($import?->error_code)->toBeNull()
        ->and($import?->photo_deleted_at)->toBeNull();
});

it('keeps money and tokens as integer columns', function () {
    $types = [];
    foreach (Schema::getColumns('photo_imports') as $column) {
        $types[$column['name']] = $column['type_name'];
    }

    expect($types['input_tokens'])->toBeIn(['int4', 'integer'])
        ->and($types['output_tokens'])->toBeIn(['int4', 'integer'])
        ->and($types['reserved_micro_usd'])->toBeIn(['int8', 'bigint'])
        ->and($types['cost_micro_usd'])->toBeIn(['int8', 'bigint']);
});

// The database check and the enum must say the same words.
it('accepts every status of the enum and refuses any other word', function () {
    foreach (PhotoImportStatus::cases() as $status) {
        // A new user each time, so two active imports never meet.
        expect(databaseErrorOf(fn () => PhotoImport::factory()->state(['status' => $status])->create()))->toBeNull();
    }

    // Written straight to the table: the model's enum cast would refuse the word before the database could.
    $row = [
        'id' => (string) Str::ulid(),
        'user_id' => User::factory()->create()->id,
        'status' => 'weird',
        'provider' => 'fake',
    ];

    expect(databaseErrorOf(fn () => DB::table('photo_imports')->insert($row)))->toBe(DB_CHECK);
});

// The same words, in the same order, in the enum and in the check the database enforces.
it('has the same statuses in the enum as in the database check', function () {
    $definition = DB::selectOne("select pg_get_constraintdef(oid) as definition from pg_constraint where conname = 'photo_imports_status_check'");

    preg_match_all("/'([a-z_]+)'/", (string) $definition?->definition, $words);

    expect($words[1])->toBe(array_map(fn (PhotoImportStatus $status): string => $status->value, PhotoImportStatus::cases()));
});

it('knows which statuses are still running', function () {
    expect(PhotoImportStatus::Queued->isActive())->toBeTrue()
        ->and(PhotoImportStatus::Processing->isActive())->toBeTrue()
        ->and(PhotoImportStatus::Done->isActive())->toBeFalse()
        ->and(PhotoImportStatus::Failed->isActive())->toBeFalse()
        ->and(PhotoImportStatus::Blocked->isActive())->toBeFalse()
        ->and(PhotoImportStatus::activeValues())->toBe(['queued', 'processing']);
});

it('refuses a negative number in any money or token column', function (string $column) {
    expect(databaseErrorOf(fn () => PhotoImport::factory()->done()->state([$column => -1])->create()))->toBe(DB_CHECK);
})->with(['input_tokens', 'output_tokens', 'cost_micro_usd']);

it('refuses a negative reservation', function () {
    expect(databaseErrorOf(fn () => PhotoImport::factory()->state(['reserved_micro_usd' => -1])->create()))->toBe(DB_CHECK);
});

// A failed statement aborts the test's transaction in Postgres, so each refusal is its own test.
it('refuses a reservation on an import that has ended', function (PhotoImportStatus $status) {
    expect(databaseErrorOf(fn () => PhotoImport::factory()->state(['status' => $status, 'reserved_micro_usd' => 1])->create()))
        ->toBe(DB_CHECK);
})->with([PhotoImportStatus::Done, PhotoImportStatus::Failed, PhotoImportStatus::Blocked]);

it('lets a queued or running import hold a reservation', function (PhotoImportStatus $status) {
    expect(databaseErrorOf(fn () => PhotoImport::factory()->state(['status' => $status, 'reserved_micro_usd' => 1])->create()))
        ->toBeNull();
})->with([PhotoImportStatus::Queued, PhotoImportStatus::Processing]);

it('refuses a second running import for the same user, even when the code is bypassed', function () {
    $user = User::factory()->create();
    PhotoImport::factory()->for($user)->create();

    expect(databaseErrorOf(fn () => PhotoImport::factory()->for($user)->processing()->create()))->toBe(DB_UNIQUE);
});

it('lets a user have any number of finished imports next to one running one', function () {
    $user = User::factory()->create();

    PhotoImport::factory()->for($user)->count(3)->done()->create();
    PhotoImport::factory()->for($user)->failed()->create();
    PhotoImport::factory()->for($user)->blocked()->create();

    expect(databaseErrorOf(fn () => PhotoImport::factory()->for($user)->create()))->toBeNull();
});

it('lets two different users each have a running import', function () {
    PhotoImport::factory()->create();

    expect(databaseErrorOf(fn () => PhotoImport::factory()->create()))->toBeNull();
});

it('refuses an import for a user that does not exist', function () {
    expect(databaseErrorOf(fn () => PhotoImport::factory()->state(['user_id' => '01zzzzzzzzzzzzzzzzzzzzzzzz'])->create()))
        ->toBe(DB_FOREIGN_KEY);
});

it('is deleted with its user', function () {
    $import = PhotoImport::factory()->done()->create();

    $import->user->delete();

    expect(PhotoImport::count())->toBe(0);
});

it('stays when the build it made is deleted for good', function () {
    $user = User::factory()->create();
    $build = Build::factory()->for($user, 'owner')->create();
    $import = PhotoImport::factory()->for($user)->done()->state(['build_id' => $build->id])->create();

    expect($import->build?->is($build))->toBeTrue();

    $build->forceDelete();

    expect($import->fresh()?->build_id)->toBeNull();
});
