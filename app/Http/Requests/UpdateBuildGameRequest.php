<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class UpdateBuildGameRequest extends FormRequest
{
    /** Runs before validation, so another user's build answers 404 and nothing else is checked. */
    public function authorize(): bool
    {
        return Gate::authorize('update', $this->route('build'))->allowed();
    }

    /**
     * `present` means the field must be sent, and it may be empty: that is how "General (any game)"
     * is chosen, and a request with no `game_id` at all is a mistake, not a choice.
     *
     * @return array<string, array<int, string|ValidationRule>>
     */
    public function rules(): array
    {
        return [
            'game_id' => ['present', 'nullable', 'string', Rule::exists('games', 'id')],
        ];
    }
}
