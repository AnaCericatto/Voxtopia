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
        Schema::create('likes', function (Blueprint $table) {
            $table->foreignUlid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUlid('build_id')->constrained()->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();

            // One like per person per build: the database itself refuses a second one.
            $table->primary(['user_id', 'build_id']);
            $table->index('build_id');
        });

        // A copy of the number of rows in `likes`, so lists do not count rows. Only SetLike
        // and RemoveUserLikes change it, always together with the rows.
        Schema::table('builds', function (Blueprint $table) {
            $table->unsignedInteger('likes_count')->default(0);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('builds', function (Blueprint $table) {
            $table->dropColumn('likes_count');
        });

        Schema::dropIfExists('likes');
    }
};
