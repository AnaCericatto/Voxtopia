<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * The search page only reads public builds that are not deleted, in one of three orders. These
     * indexes hold just those builds, so saving a private build does not touch them (saving is the
     * heavy request), and each one already has its order, so a page is read from the start of the index.
     */
    public function up(): void
    {
        $public = "WHERE visibility = 'public' AND deleted_at IS NULL";

        DB::statement("CREATE INDEX builds_public_newest_index ON builds (created_at DESC, id DESC) {$public}");
        DB::statement("CREATE INDEX builds_public_liked_index ON builds (likes_count DESC, created_at DESC, id DESC) {$public}");
        DB::statement("CREATE INDEX builds_public_blocks_index ON builds (block_count DESC, created_at DESC, id DESC) {$public}");
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS builds_public_newest_index');
        DB::statement('DROP INDEX IF EXISTS builds_public_liked_index');
        DB::statement('DROP INDEX IF EXISTS builds_public_blocks_index');
    }
};
