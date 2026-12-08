<?php

namespace App\Http\Requests\Settings;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

class ProfileUpdateRequest extends FormRequest
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        if (config('fortify.lowercase_usernames') && is_string($this->input('email'))) {
            $this->merge(['email' => Str::lower($this->input('email'))]);
        }

        if (is_string($this->input('username'))) {
            $this->merge(['username' => User::normalizeUsername($this->input('username'))]);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var User $user */
        $user = $this->user();

        $rules = [
            ...$this->profileRules($user->id),
            'bio' => $this->bioRules(),
        ];

        // A new email address is the key to "forgot password", so changing it needs the password.
        // Someone with a stolen session does not have it.
        if (is_string($this->input('email')) && strcasecmp($this->input('email'), $user->email) !== 0) {
            $rules['current_password'] = $this->currentPasswordRules();
        }

        return $rules;
    }
}
