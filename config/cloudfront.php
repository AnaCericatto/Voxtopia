<?php

return [
    // The demo runs behind Amazon CloudFront. CloudFront adds this secret to every request it
    // sends to the server (the custom header X-Origin-Verify), so a request that comes any other
    // way is refused. Leave it empty on your computer: then nothing changes.
    'origin_secret' => env('CLOUDFRONT_ORIGIN_SECRET'),
];
