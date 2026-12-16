<?php
declare(strict_types=1);

final class Config
{
    /** @var array<string, mixed>|null */
    private static $data = null;

    /**
     * @return array<string, mixed>
     */
    public static function all(): array
    {
        if (self::$data !== null) {
            return self::$data;
        }

        $root = dirname(__DIR__);
        $localPath = $root . '/config/config.php';
        $examplePath = $root . '/config/config.example.php';

        if (is_file($localPath)) {
            self::$data = require $localPath;
        } else {
            self::$data = require $examplePath;
        }

        return self::$data;
    }

    /**
     * @param string $section
     * @param string $key
     * @param mixed $default
     * @return mixed
     */
    public static function get(string $section, string $key, $default = null)
    {
        $all = self::all();
        return isset($all[$section][$key]) ? $all[$section][$key] : $default;
    }
}
