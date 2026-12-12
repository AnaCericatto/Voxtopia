<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('games', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('name', 50);
            $table->string('slug', 50)->unique();
            $table->timestamps();
        });

        // A slug is lowercase words joined by single hyphens ("minecraft", "animal-crossing").
        // It ends up in web addresses (the Explore filter), so the database guards it too.
        DB::statement('ALTER TABLE games ADD CONSTRAINT games_slug_check CHECK (slug ~ \'^[a-z0-9]+(-[a-z0-9]+)*$\')');

        Schema::table('builds', function (Blueprint $table) {
            // Empty means "general / any game". Deleting a game keeps its builds and makes them general.
            $table->foreignUlid('game_id')->nullable()->constrained('games')->nullOnDelete();
            $table->index('game_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('builds', function (Blueprint $table) {
            $table->dropConstrainedForeignId('game_id');
        });

        Schema::dropIfExists('games');
    }
};
