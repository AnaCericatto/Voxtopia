<?php

declare(strict_types=1);

it('does not expose the dev pages outside the local environment', function () {
    $this->withoutVite();

    $this->get('/dev/scene')->assertNotFound();
});
