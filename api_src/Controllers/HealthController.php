<?php
declare(strict_types=1);

final class HealthController
{
    public static function handle(): void
    {
        $dbOk = false;
        try {
            Database::pdo()->query('SELECT 1');
            $dbOk = true;
        } catch (Throwable $e) {
            $dbOk = false;
        }

        Response::json([
            'ok' => true,
            'service' => 'idrokit-api',
            'phase' => 2,
            'php_version' => PHP_VERSION,
            'database_connected' => $dbOk,
            'gemini_configured' => ((string)Config::get('gemini', 'api_key', '')) !== '',
            'server_time' => gmdate('c'),
        ]);
    }
}
