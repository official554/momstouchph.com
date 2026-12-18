<!doctype html>
<html lang="en" class="portal-splash-active">
<head>
@php
    $assetManifest = json_decode(file_get_contents(public_path('assets/legacy/manifest.json')), true, 512, JSON_THROW_ON_ERROR);
    $referralCode = request()->query('ref');
    $referralCode = is_string($referralCode) ? substr(trim($referralCode), 0, 80) : '';
    $specialReferralCode = request()->query('special_ref');
    $specialReferralCode = is_string($specialReferralCode) ? substr(trim($specialReferralCode), 0, 80) : '';
    $isSpecialReferralShare = $specialReferralCode !== '';
    $isReferralShare = $referralCode !== '' || $isSpecialReferralShare;
    $shareCode = $isSpecialReferralShare ? $specialReferralCode : $referralCode;
    $shareParameter = $isSpecialReferralShare ? 'special_ref' : 'ref';
    $socialUrl = $isReferralShare ? url('/').'?'.$shareParameter.'='.rawurlencode($shareCode) : url('/login');
    $socialTitle = $isSpecialReferralShare
        ? 'A special Mom’s Touch invitation'
        : ($isReferralShare ? 'You’re invited to join Mom’s Touch' : 'Mom\'s Touch Philippines — Member Portal');
    $socialDescription = $isSpecialReferralShare
        ? 'Share a special invitation to the Mom’s Touch Members Club with a seminar image preview.'
        : ($isReferralShare
            ? 'Explore the Mom’s Touch Members Club, member updates, events, and more through this referral link.'
            : 'Sign in to the official Mom\'s Touch Philippines Member Portal to manage your account, rewards, and member services.');
    $openGraphDescription = $isReferralShare
        ? $socialDescription
        : 'Access your Mom\'s Touch Philippines member account.';
    $socialImage = $isSpecialReferralShare
        ? url('/Seminar%20room%20with%20refreshed%20Mom%E2%80%99s%20Touch%20banners.png?v=20261125-special-preview')
        : url('/og-cover.jpg');
    $socialImageType = $isSpecialReferralShare ? 'image/png' : 'image/jpeg';
    $socialImageWidth = $isSpecialReferralShare ? 1672 : 1200;
    $socialImageHeight = $isSpecialReferralShare ? 941 : 630;
    $socialImageAlt = $isSpecialReferralShare
        ? 'Mom’s Touch Philippine expansion seminar presentation'
        : 'Mom’s Touch member portal with a chicken burger';
@endphp
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no">
<meta name="theme-color" content="#f4ad19"><meta name="description" content="{{ $socialDescription }}">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Mom’s Touch"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<title>{{ $socialTitle }}</title>
<link rel="canonical" href="{{ url('/') }}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Mom’s Touch">
<meta property="og:title" content="{{ $socialTitle }}"><meta property="og:description" content="{{ $openGraphDescription }}">
<meta property="og:url" content="{{ $socialUrl }}"><meta property="og:image" content="{{ $socialImage }}">
<meta property="og:image:secure_url" content="{{ $socialImage }}"><meta property="og:image:type" content="{{ $socialImageType }}">
<meta property="og:image:width" content="{{ $socialImageWidth }}"><meta property="og:image:height" content="{{ $socialImageHeight }}">
<meta property="og:image:alt" content="{{ $socialImageAlt }}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{{ $socialTitle }}">
<meta name="twitter:description" content="{{ $socialDescription }}"><meta name="twitter:image" content="{{ $socialImage }}">
<link rel="icon" type="image/png" sizes="512x512" href="/assets/home-screen-icon-512.png"><link rel="apple-touch-icon" sizes="512x512" href="/assets/home-screen-icon-512.png"><link rel="manifest" href="/site.webmanifest"><link rel="stylesheet" href="{{ $assetManifest['fonts.css'] }}"><link rel="stylesheet" href="{{ $assetManifest['style.css'] }}"><link rel="stylesheet" href="{{ $assetManifest['admin.css'] }}"><link rel="stylesheet" href="{{ $assetManifest['install-popup.css'] }}"><link rel="stylesheet" href="{{ $assetManifest['deposit-receipt.css'] }}">
</head>
<body class="portal-splash-active">
<x-meta-pixel />
<div id="portal-loader" class="portal-loader" role="status" aria-label="Loading Mom's Touch"><div class="portal-loader-content"><video class="portal-loader-foreground" autoplay muted playsinline preload="auto" disablepictureinpicture aria-hidden="true"><source media="(max-width: 800px)" src="{{ asset('momstouchph.mp4') }}" type="video/mp4"><source src="{{ asset('Moms touch.mp4') }}" type="video/mp4"></video><img class="portal-loader-fallback" src="/assets/brand.webp" alt="Mom's Touch"><video class="portal-loader-background" muted playsinline preload="auto" disablepictureinpicture aria-hidden="true"><source media="(max-width: 800px)" src="{{ asset('momstouchph.mp4') }}" type="video/mp4"><source src="{{ asset('Moms touch.mp4') }}" type="video/mp4"></video></div><img class="portal-loader-brand" src="/assets/brand.webp" alt="" aria-hidden="true"></div>
<div id="app"></div><div id="modal-root"></div><div id="toast" role="status" aria-live="polite"></div>
<script nonce="{{ request()->attributes->get('csp_nonce') }}">window.PORTAL_CONFIG = {laravel: true, financial_operations_enabled: @json((bool) config('portal.financial_operations_enabled')), registration_enabled: @json((bool) config('portal.registration_enabled')), google_login_enabled: @json((bool) config('services.google.client_id') && (bool) config('services.google.client_secret')), demo_deposit_qr: @json((bool) config('portal.deposit_qr_demo_mode')), web_push_public_key: @json(config('webpush.vapid.public_key')), csrf: @json(csrf_token())};</script>
<script src="{{ $assetManifest['investment-plans.js'] }}" defer></script><script src="{{ $assetManifest['franchising.js'] }}" defer></script><script src="{{ $assetManifest['account-workflows.js'] }}" defer></script><script src="{{ $assetManifest['admin.js'] }}" defer></script><script src="{{ $assetManifest['install-popup.js'] }}" defer></script><script src="{{ $assetManifest['deposit-receipt.js'] }}" defer></script><script src="{{ $assetManifest['app.js'] }}" defer></script><script src="{{ $assetManifest['push-notifications.js'] }}" defer></script>
</body>
</html>
