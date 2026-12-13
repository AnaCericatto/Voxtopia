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
        Schema::create('tags', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('name', 30);
            $table->string('slug', 30)->unique();
            $table->timestamps();
        });

        // A slug is lowercase words joined by single hyphens ("castle", "pixel-art"). It ends up in
        // web addresses (the Explore filter), so the database guards it too.
        DB::statement('ALTER TABLE tags ADD CONSTRAINT tags_slug_check CHECK (slug ~ \'^[a-z0-9]+(-[a-z0-9]+)*$\')');

        // A real table with real foreign keys, so a deleted build (or user) takes its rows with it,
        // also when it goes through a mass delete or a database cascade that no model event sees.
        // Pieces will get their own table the same way when they are taggable.
        Schema::create('build_tag', function (Blueprint $table) {
            $table->foreignUlid('build_id')->constrained()->cascadeOnDelete();
            $table->foreignUlid('tag_id')->constrained()->cascadeOnDelete();

            $table->primary(['build_id', 'tag_id']);
            $table->index('tag_id'); // "the builds with this tag", for Explore
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('build_tag');
        Schema::dropIfExists('tags');
    }
};
