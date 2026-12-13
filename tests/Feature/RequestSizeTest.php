<?php

/*
| The save route refuses a body bigger than `builds.limits.request_bytes` before anything reads
| the JSON (LimitRequestSize). A tiny limit is set in each test, so the payloads stay small.
*/

it('refuses a save that is bigger than the limit, and saves nothing', function () {
    [$user, $piece, $build] = userWithSavedBuild();
    $before = buildSnapshot($build);

    config(['builds.limits.request_bytes' => 50]);

    $this->actingAs($user)
        ->putJson(route('builds.update', $build), savePayload($piece, ['title' => 'Too big']))
        ->assertStatus(413);

    expect(buildSnapshot($build))->toBe($before);
});

it('tells the editor what happened and keeps its work, when the save is too big', function () {
    [$user, $piece, $build] = userWithSavedBuild();

    config(['builds.limits.request_bytes' => 50]);

    // A real JSON body, like the editor sends, but without the "Accept: JSON" header that putJson adds,
    // so the app answers like it does for an Inertia page.
    $this->actingAs($user)
        ->call(
            'PUT',
            route('builds.update', $build),
            server: ['CONTENT_TYPE' => 'application/json', 'HTTP_X_INERTIA' => 'true'],
            content: (string) json_encode(savePayload($piece, ['title' => 'Too big'])),
        )
        ->assertRedirect()
        ->assertSessionHasErrors(['request' => __('errors.too_large')]);
});

it('lets a save through when it is under the limit', function () {
    [$user, $piece, $build] = userWithSavedBuild();
    $before = buildSnapshot($build);

    $this->actingAs($user)
        ->putJson(route('builds.update', $build), savePayload($piece, ['version' => $build->version, 'title' => 'Fits']))
        ->assertSessionHasNoErrors();

    expect($build->fresh()?->title)->toBe('Fits')
        // Proves the snapshot can see a change: the tests above would pass for the wrong reason if it could not.
        ->and(buildSnapshot($build))->not->toBe($before);
});
