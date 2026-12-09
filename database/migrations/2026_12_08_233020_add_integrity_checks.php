<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Rules the code already follows, now also enforced by the database, like `block_count >= 0`.
     * Postgres has no unsigned numbers, so a counter could go below zero by a bug; and email
     * and username are always stored in lowercase, so two accounts can never differ by case only.
     */
    public function up(): void
    {
        DB::statement('ALTER TABLE builds ADD CONSTRAINT builds_likes_count_check CHECK (likes_count >= 0)');
        DB::statement('ALTER TABLE users ADD CONSTRAINT users_email_lowercase_check CHECK (email = lower(email))');
        DB::statement("ALTER TABLE users ADD CONSTRAINT users_username_check CHECK (username ~ '^[a-z0-9_]{3,30}$')");
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE users DROP CONSTRAINT users_username_check');
        DB::statement('ALTER TABLE users DROP CONSTRAINT users_email_lowercase_check');
        DB::statement('ALTER TABLE builds DROP CONSTRAINT builds_likes_count_check');
    }
};
