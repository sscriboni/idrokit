<?php
declare(strict_types=1);

/**
 * Copia questo file in config/config.php (ignorato da git) e compila i tuoi valori.
 * Su shared hosting posiziona config/ e api_src/ fuori dalla webroot (public/).
 */
return [
    'db' => [
        'host' => getenv('DB_HOST') ?: '127.0.0.1',
        'port' => (int)(getenv('DB_PORT') ?: 3306),
        'name' => getenv('DB_NAME') ?: 'idrokit',
        'user' => getenv('DB_USER') ?: 'root',
        'pass' => getenv('DB_PASS') ?: '',
        'prefix' => getenv('DB_PREFIX') ?: 'idrokit_',
    ],
    'auth' => [
        // Genera una stringa casuale lunga >= 32 caratteri (es. openssl rand -hex 32)
        'jwt_secret' => getenv('JWT_SECRET') ?: 'CAMBIA_QUESTA_CHIAVE_SEGRETA_LUNGA_ALMENO_32_CHAR',
        'jwt_ttl_seconds' => 60 * 60 * 24 * 30, // 30 giorni per uso mobile
    ],
    'gemini' => [
        'api_key' => getenv('GEMINI_API_KEY') ?: '',
        'model' => getenv('GEMINI_MODEL') ?: 'gemini-2.5-flash',
        'timeout_seconds' => 25,
        'default_monthly_quota' => 50,
        'hourly_rate_limit' => 10,
    ],
    'cors' => [
        // In produzione imposta l'origin esatta (es. 'https://tuodominio.it')
        'allowed_origin' => getenv('APP_CORS_ORIGIN') ?: '*',
    ],
];
