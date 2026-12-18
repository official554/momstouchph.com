@php
    $pixelEnabled = (bool) config('meta-pixel.enabled')
        && app()->environment('production')
        && filled(config('meta-pixel.pixel_id'));
    $marketingConsent = request()->cookie('meta_pixel_consent');
@endphp

@if ($pixelEnabled)
    <link rel="stylesheet" href="/assets/meta-pixel.css?v=20261218">
    @if ($marketingConsent === 'accepted')
        <noscript>
            <img height="1" width="1" style="display:none"
                 src="https://www.facebook.com/tr?id={{ rawurlencode((string) config('meta-pixel.pixel_id')) }}&amp;ev=PageView&amp;noscript=1"
                 alt="">
        </noscript>
    @endif
    <script nonce="{{ request()->attributes->get('csp_nonce') }}"
            src="/assets/legacy/meta-pixel.js?v=20261218"
            defer
            data-pixel-id="{{ e((string) config('meta-pixel.pixel_id')) }}"
            data-debug="{{ config('meta-pixel.debug') ? 'true' : 'false' }}"
            data-nonce="{{ e((string) request()->attributes->get('csp_nonce')) }}">
    </script>
@endif
