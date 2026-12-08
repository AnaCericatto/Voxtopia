<?php

namespace App\Http\Resources;

use App\Models\Build;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A public build as a card on someone's profile. Only what the card shows: no `data`, no
 * visibility (they are all public) and no user id.
 *
 * @mixin Build
 */
class ProfileBuildResource extends JsonResource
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
        ];
    }
}
