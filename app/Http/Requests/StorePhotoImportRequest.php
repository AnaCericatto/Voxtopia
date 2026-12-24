<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StorePhotoImportRequest extends FormRequest
{
    /**
     * The checks run on the content of the file, not on its name or on what the browser says:
     * `mimetypes` reads the file itself, so a PHP file renamed to .jpg is refused. The size in pixels
     * is checked afterwards by PhotoReencoder, from the header, before anything is decoded. There is
     * no SVG (it can carry a script) and no GIF (it can move).
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'photo' => [
                'bail',
                'required',
                'file',
                'mimetypes:image/jpeg,image/png,image/webp',
                'max:'.config()->integer('ai.photo.max_kilobytes'),
            ],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'photo.mimetypes' => __('ai.photo.type'),
            'photo.max' => __('ai.photo.too_large', ['mb' => intdiv(config()->integer('ai.photo.max_kilobytes'), 1024)]),
        ];
    }
}
