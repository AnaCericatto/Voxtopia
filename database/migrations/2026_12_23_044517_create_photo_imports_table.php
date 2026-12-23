<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One row for every photo a user sent to be turned into a build (docs/m2.5-ai-and-sign-in.md).
     * The row is also the ledger of the AI budget: money is whole micro-dollars (1 USD = 1,000,000),
     * never a float.
     */
    public function up(): void
    {
        Schema::create('photo_imports', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('user_id')->constrained()->cascadeOnDelete();
            $table->string('status');
            $table->string('provider', 30);
            // The build that came out of it. If that build is deleted for good, the import stays.
            $table->foreignUlid('build_id')->nullable()->constrained()->nullOnDelete();
            $table->string('error_code', 60)->nullable();
            $table->unsignedInteger('input_tokens')->default(0);
            $table->unsignedInteger('output_tokens')->default(0);
            // Money held for a running job, at the worst case. Becomes 0 when the real cost is known.
            $table->unsignedBigInteger('reserved_micro_usd')->default(0);
            // What the provider really charged. 0 for a job that failed before spending anything.
            $table->unsignedBigInteger('cost_micro_usd')->default(0);
            $table->timestamp('photo_deleted_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'created_at']);
            // The month's total is summed over a range of created_at.
            $table->index('created_at');
        });

        // Postgres has no unsigned numbers (Laravel's "unsigned" is only a hint here), so the rule is written out.
        DB::statement("ALTER TABLE photo_imports ADD CONSTRAINT photo_imports_status_check CHECK (status IN ('queued', 'processing', 'done', 'failed', 'blocked'))");
        DB::statement('ALTER TABLE photo_imports ADD CONSTRAINT photo_imports_numbers_check CHECK (input_tokens >= 0 AND output_tokens >= 0 AND reserved_micro_usd >= 0 AND cost_micro_usd >= 0)');

        // Only a running job may hold money. A job that is marked done or failed without settling or
        // releasing its reservation is a bug, and this makes it an error instead of a budget that
        // shrinks for ever.
        DB::statement("ALTER TABLE photo_imports ADD CONSTRAINT photo_imports_reserved_check CHECK (reserved_micro_usd = 0 OR status IN ('queued', 'processing'))");

        // One running import per user, enforced by the database itself: a second one is refused
        // even if two requests get past the check in the code at the same moment.
        DB::statement("CREATE UNIQUE INDEX photo_imports_one_active_per_user ON photo_imports (user_id) WHERE status IN ('queued', 'processing')");
    }

    public function down(): void
    {
        Schema::dropIfExists('photo_imports');
    }
};
