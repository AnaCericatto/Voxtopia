<?php

namespace App\Providers;

use App\Models\User;
use App\Support\Ai\PhotoProviderFactory;
use App\Support\Ai\PhotoToPlanProvider;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Not a singleton: the adapter is chosen from the config at the moment it is asked for.
        $this->app->bind(PhotoToPlanProvider::class, fn (): PhotoToPlanProvider => PhotoProviderFactory::fromConfig());
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        JsonResource::withoutWrapping();

        // Saving a build: 30 a minute per person is far more than anyone clicks Save.
        RateLimiter::for('build-saves', function (Request $request): Limit {
            /** @var User $user */
            $user = $request->user();

            return Limit::perMinute(30)->by((string) $user->id);
        });

        // Guests have no id, so they are counted by address.
        RateLimiter::for('build-views', function (Request $request): Limit {
            $user = $request->user();

            return Limit::perMinute(60)->by($user instanceof User ? (string) $user->id : ($request->ip() ?? 'unknown'));
        });

        RateLimiter::for('profile-views', function (Request $request): Limit {
            $user = $request->user();

            return Limit::perMinute(60)->by($user instanceof User ? (string) $user->id : ($request->ip() ?? 'unknown'));
        });

        RateLimiter::for('explore', function (Request $request): Limit {
            $user = $request->user();

            return Limit::perMinute(60)->by($user instanceof User ? (string) $user->id : ($request->ip() ?? 'unknown'));
        });

        // Two limits at once: a burst of a few, and a ceiling for the whole day.
        RateLimiter::for('avatar-uploads', function (Request $request): array {
            /** @var User $user */
            $user = $request->user();

            return [
                Limit::perMinute(5)->by((string) $user->id),
                Limit::perDay(30)->by((string) $user->id),
            ];
        });

        RateLimiter::for('photo-uploads', function (Request $request): array {
            /** @var User $user */
            $user = $request->user();

            return [
                Limit::perMinute(3)->by((string) $user->id),
                Limit::perDay(20)->by((string) $user->id),
            ];
        });

        RateLimiter::for('build-writes', function (Request $request): Limit {
            /** @var User $user */
            $user = $request->user();

            return Limit::perMinute(30)->by((string) $user->id);
        });

        RateLimiter::for('account-writes', function (Request $request): Limit {
            /** @var User $user */
            $user = $request->user();

            return Limit::perMinute(10)->by((string) $user->id);
        });

        RateLimiter::for('auth-pages', fn (Request $request): Limit => Limit::perMinute(30)->by($request->ip() ?? 'unknown'));

        RateLimiter::for('build-copies', function (Request $request): Limit {
            /** @var User $user */
            $user = $request->user();

            return Limit::perMinute(10)->by((string) $user->id);
        });

        RateLimiter::for('build-likes', function (Request $request): Limit {
            /** @var User $user */
            $user = $request->user();

            return Limit::perMinute(60)->by((string) $user->id);
        });

        RateLimiter::for('build-sharing', function (Request $request): Limit {
            /** @var User $user */
            $user = $request->user();

            return Limit::perMinute(20)->by((string) $user->id);
        });
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
