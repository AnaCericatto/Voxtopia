<?php

use App\Http\Middleware\TrustCloudFront;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

beforeEach(function (): void {
    config(['app.url' => 'https://d111111abcdef8.cloudfront.net']);

    Route::get('/_seen', fn (Request $request) => response()->json([
        'ip' => $request->ip(),
        'secure' => $request->isSecure(),
        'host' => $request->getHost(),
        'url' => url('/builds'),
    ]));
});

function viaCloudFront(string $viewer = '203.0.113.9:46532', array $extra = []): array
{
    return [
        'X-Origin-Verify' => 'a-long-secret',
        'CloudFront-Viewer-Address' => $viewer,
        'Host' => 'ec2-1-2-3-4.compute-1.amazonaws.com',
        ...$extra,
    ];
}

it('does nothing when no secret is set', function (): void {
    config(['cloudfront.origin_secret' => null]);

    $this->get('/_seen')
        ->assertOk()
        ->assertJsonPath('ip', '127.0.0.1')
        ->assertJsonPath('secure', false);
});

it('refuses a request without the secret header', function (): void {
    config(['cloudfront.origin_secret' => 'a-long-secret']);

    $this->get('/_seen')->assertForbidden();
});

it('refuses a request with the wrong secret', function (): void {
    config(['cloudfront.origin_secret' => 'a-long-secret']);

    $this->withHeaders(viaCloudFront(extra: ['X-Origin-Verify' => 'guess']))
        ->get('/_seen')
        ->assertForbidden();
});

it('lets the health check through without the secret', function (): void {
    config(['cloudfront.origin_secret' => 'a-long-secret']);

    $this->get('/up')->assertOk();
});

it('makes the request look the way the visitor made it', function (): void {
    config(['cloudfront.origin_secret' => 'a-long-secret']);

    $this->withHeaders(viaCloudFront())
        ->get('/_seen')
        ->assertOk()
        ->assertJsonPath('ip', '203.0.113.9')
        ->assertJsonPath('secure', true)
        ->assertJsonPath('host', 'd111111abcdef8.cloudfront.net')
        ->assertJsonPath('url', 'https://d111111abcdef8.cloudfront.net/builds');
});

it('reads an IPv6 address of the visitor', function (): void {
    config(['cloudfront.origin_secret' => 'a-long-secret']);

    $this->withHeaders(viaCloudFront('[2001:db8::1]:46532'))
        ->get('/_seen')
        ->assertJsonPath('ip', '2001:db8::1');
});

it('does not trust X-Forwarded-For', function (): void {
    config(['cloudfront.origin_secret' => 'a-long-secret']);

    $this->withHeaders(viaCloudFront(extra: ['X-Forwarded-For' => '9.9.9.9']))
        ->get('/_seen')
        ->assertJsonPath('ip', '203.0.113.9');
});

it('keeps the connection address when the viewer address is missing or broken', function (?string $header): void {
    config(['cloudfront.origin_secret' => 'a-long-secret']);

    $headers = viaCloudFront();
    unset($headers['CloudFront-Viewer-Address']);

    if ($header !== null) {
        $headers['CloudFront-Viewer-Address'] = $header;
    }

    $this->withHeaders($headers)->get('/_seen')->assertOk()->assertJsonPath('ip', '127.0.0.1');
})->with([null, 'nonsense', '999.1.1.1:80', '203.0.113.9']);

it('reads the address from the header value', function (): void {
    expect(TrustCloudFront::viewerIp('203.0.113.9:46532'))->toBe('203.0.113.9')
        ->and(TrustCloudFront::viewerIp('[2001:db8::1]:46532'))->toBe('2001:db8::1')
        ->and(TrustCloudFront::viewerIp('x'))->toBeNull()
        ->and(TrustCloudFront::viewerIp(null))->toBeNull();
});
