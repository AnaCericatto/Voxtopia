<?php

namespace App\Http\Requests;

use App\Enums\BuildVisibility;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class UpdateBuildSharingRequest extends FormRequest
{
    /** Runs before validation, so another user's build answers 404 and nothing else is checked. */
    public function authorize(): bool
    {
        return Gate::authorize('share', $this->route('build'))->allowed();
    }

    /**
     * @return array<string, array<int, string|ValidationRule>>
     */
    public function rules(): array
    {
        return [
            'visibility' => ['required_without:allow_copy', 'nullable', Rule::enum(BuildVisibility::class)],
            'allow_copy' => ['required_without:visibility', 'nullable', 'boolean'],
        ];
    }
}
