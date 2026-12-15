<?php

namespace App\Http\Resources;

use App\Models\Build;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A public build as a card on the search page. Only what the card shows: no `data`, no visibility
 * (they are all public), no user id and never the email of the author. It needs the owner, the game
 * and the tags loaded (BuildSearch does that), so a page is a fixed number of queries.
 *
 * @mixin Build
 */
class BuildCardResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'block_count' => $this->block_count,
            'likes_count' => $this->likes_count,
            'created_at' => $this->created_at,
            'author' => $this->whenLoaded('owner', fn () => $this->owner === null ? null : [
                'name' => $this->owner->name,
                'username' => $this->owner->username,
            ]),
            'game' => $this->whenLoaded('game', fn () => $this->game === null ? null : [
                'name' => $this->game->name,
                'slug' => $this->game->slug,
            ]),
            'tags' => $this->whenLoaded('tags', fn () => TagResource::collection($this->tags)),
        ];
    }
}
