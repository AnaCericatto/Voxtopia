<?php

namespace App\Http\Requests;

use App\Models\Build;
use App\Support\Builds\BuildLimits;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreBuildRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Build::class) ?? false;
    }

    /**
     * @return array<string, array<int, string|ValidationRule>>
     */
    public function rules(): array
    {
        $limits = BuildLimits::fromConfig();

        return [
            'title' => ['required', 'string', 'max:'.$limits->title],
            'game_id' => ['nullable', 'string', Rule::exists('games', 'id')],
            'size' => ['required', 'array'],
            'size.w' => ['required', 'integer', 'between:1,'.$limits->width],
            'size.h' => ['required', 'integer', 'between:1,'.$limits->height],
            'size.d' => ['required', 'integer', 'between:1,'.$limits->depth],
        ];
    }
}
