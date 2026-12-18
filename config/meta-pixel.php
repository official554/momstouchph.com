<?php

return [
    'pixel_id' => env('META_PIXEL_ID', ''),
    'enabled' => (bool) env('META_PIXEL_ENABLED', false),
    'debug' => (bool) env('META_PIXEL_DEBUG', false),
];
