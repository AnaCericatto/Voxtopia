<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('builds', function (Blueprint $table) {
            // The build this one was copied from. Null for builds made from scratch, and when
            // the original is deleted for good. A soft-deleted original keeps the link, but the
            // page does not show it.
            $table->foreignUlid('forked_from_id')->nullable()->constrained('builds')->nullOnDelete();
            $table->index('forked_from_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('builds', function (Blueprint $table) {
            $table->dropConstrainedForeignId('forked_from_id');
        });
    }
};
