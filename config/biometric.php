<?php

return [
    'middleware_url' => env('BIOMETRIC_MIDDLEWARE_URL', 'http://127.0.0.1:8080'),
    'middleware_token' => env('BIOMETRIC_MIDDLEWARE_TOKEN', ''),
    'sync_interval_minutes' => (int) env('BIOMETRIC_SYNC_INTERVAL', 5),
    'debounce_seconds' => (int) env('BIOMETRIC_DEBOUNCE_SECONDS', 120),
    'default_timezone' => env('BIOMETRIC_DEFAULT_TIMEZONE', 'Asia/Karachi'),
    'heartbeat_timeout_minutes' => (int) env('BIOMETRIC_HEARTBEAT_TIMEOUT', 15),
];
