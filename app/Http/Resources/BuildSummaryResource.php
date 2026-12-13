<?php

namespace App\Http\Resources;

use App\Models\Build;
use App\Models\Tag;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A build as a row in "My builds". It has no `data`: the list query does not load that column.
 *
 * @mixin Build
 */
class BuildSummaryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'visibility' => $this->visibility->value,
            'block_count' => $this->block_count,
            'likes_count' => $this->likes_count,
            'game' => $this->whenLoaded('game', fn () => $this->game === null ? null : [
                'name' => $this->game->name,
                'slug' => $this->game->slug,
            ]),
            'tags' => $this->whenLoaded('tags', fn () => $this->tags->map(fn (Tag $tag): array => [
                'name' => $tag->name,
                'slug' => $tag->slug,
            ])->all()),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
