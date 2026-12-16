<?php
declare(strict_types=1);

final class Database
{
    /** @var PDO|null */
    private static $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        $host = (string)Config::get('db', 'host', '127.0.0.1');
        $port = (int)Config::get('db', 'port', 3306);
        $name = (string)Config::get('db', 'name', 'idrokit');
        $user = (string)Config::get('db', 'user', 'root');
        $pass = (string)Config::get('db', 'pass', '');

        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $name);

        self::$pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);

        return self::$pdo;
    }

    /**
     * Restituisce il nome tabella con prefisso configurato (default: idrokit_).
     */
    public static function table(string $baseName): string
    {
        $rawPrefix = (string)Config::get('db', 'prefix', 'idrokit_');
        $prefix = preg_replace('/[^a-zA-Z0-9_]/', '', $rawPrefix);
        $cleanName = preg_replace('/[^a-zA-Z0-9_]/', '', $baseName);
        return $prefix . $cleanName;
    }
}
