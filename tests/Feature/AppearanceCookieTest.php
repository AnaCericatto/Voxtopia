<?php

test('a known appearance cookie reaches the page', function (string $appearance) {
    $this->withUnencryptedCookie('appearance', $appearance)
        ->get(route('home'))
        ->assertSee("const appearance = '{$appearance}';", false);
})->with(['light', 'dark', 'system']);

test('an unknown appearance cookie falls back to system', function () {
    $this->withUnencryptedCookie('appearance', "x';alert(1);//")
        ->get(route('home'))
        ->assertSee("const appearance = 'system';", false)
        ->assertDontSee('alert(1)', false);
});

test('a missing appearance cookie means system', function () {
    $this->get(route('home'))
        ->assertSee("const appearance = 'system';", false);
});
