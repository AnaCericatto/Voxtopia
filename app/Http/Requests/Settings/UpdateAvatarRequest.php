<?php

namespace App\Http\Requests\Settings;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateAvatarRequest extends FormRequest
{
    /**
     * The checks run on the content of the file, not on its name or on what the browser says:
     * `mimetypes` reads the file itself. There is no SVG (it can carry a script) and no GIF (it can
     * move). The size in pixels is read from the file header, before anything is decoded.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $min = config()->integer('avatars.min_pixels');
        $max = config()->integer('avatars.max_pixels');

        return [
            'avatar' => [
                'required',
                'file',
                'mimetypes:image/jpeg,image/png,image/webp',
                'max:'.config()->integer('avatars.max_kilobytes'),
                "dimensions:min_width={$min},min_height={$min},max_width={$max},max_height={$max}",
            ],
        ];
    }
}
