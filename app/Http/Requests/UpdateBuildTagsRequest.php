<?php

namespace App\Http\Requests;

use App\Models\Tag;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class UpdateBuildTagsRequest extends FormRequest
{
    /** Runs before validation, so another user's build answers 404 and nothing else is checked. */
    public function authorize(): bool
    {
        return Gate::authorize('update', $this->route('build'))->allowed();
    }

    /**
     * What was typed becomes a slug first, and repeats collapse ("Castle" and "castle " are one tag),
     * so the rules below judge the tag that would be stored and the limit counts real tags.
     */
    protected function prepareForValidation(): void
    {
        $tags = $this->input('tags');

        if (is_array($tags)) {
            $this->merge(['tags' => array_values(array_unique(
                array_map(fn (mixed $tag): mixed => is_string($tag) ? Tag::slugFor($tag) : $tag, $tags),
                SORT_REGULAR,
            ))]);
        }
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'tags.max' => 'A build can have at most :max tags.',
            'tags.*.required' => 'A tag needs letters or numbers.',
            'tags.*.string' => 'A tag needs letters or numbers.',
            'tags.*.regex' => 'A tag needs letters or numbers.',
            'tags.*.min' => 'A tag needs at least :min characters.',
            'tags.*.max' => 'A tag can have at most :max characters.',
        ];
    }

    /**
     * `present` means the field must be sent, and it may be an empty list: that is how all the tags
     * are removed, and a request with no `tags` at all is a mistake, not a choice.
     *
     * @return array<string, array<int, string|ValidationRule>>
     */
    public function rules(): array
    {
        return [
            'tags' => ['present', 'array', 'max:'.Tag::MAX_PER_BUILD],
            'tags.*' => [
                'required',
                'string',
                'min:'.Tag::MIN_LENGTH,
                'max:'.Tag::MAX_LENGTH,
                'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/',
            ],
        ];
    }
}
