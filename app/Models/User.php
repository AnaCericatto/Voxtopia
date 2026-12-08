<?php

namespace App\Models;

use App\Support\Avatars;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * @property string $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property string $username
 * @property string|null $bio
 * @property string|null $avatar_path
 */
#[Fillable(['name', 'username', 'email', 'bio', 'password'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasUlids, Notifiable, TwoFactorAuthenticatable;

    /** @var list<string> */
    public const RESERVED_USERNAMES = [
        'admin', 'administrator', 'api', 'app', 'auth', 'build', 'builds', 'dashboard',
        'explore', 'help', 'login', 'logout', 'me', 'new', 'null', 'official', 'pieces', 'register',
        'root', 'search', 'settings', 'support', 'system', 'u', 'user', 'users', 'voxtopia',
    ];

    public const BIO_MAX_LENGTH = 280;

    public static function normalizeUsername(string $username): string
    {
        return Str::lower(trim($username));
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

    /** The public address of the photo, or null when the person has none (the initials show). */
    public function avatarUrl(): ?string
    {
        return Avatars::url($this->avatar_path);
    }

    /** @return HasMany<Build, $this> */
    public function builds(): HasMany
    {
        return $this->hasMany(Build::class);
    }
}
