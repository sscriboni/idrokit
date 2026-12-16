<?php
declare(strict_types=1);

/**
 * Implementazione JWT HS256 leggera (zero dipendenze Composer).
 */
final class Jwt
{
    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        $remainder = strlen($data) % 4;
        if ($remainder > 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        $decoded = base64_decode(strtr($data, '-_', '+/'), true);
        return $decoded === false ? '' : $decoded;
    }

    /**
     * @param array<string, mixed> $claims
     */
    public static function encode(array $claims, string $secret, int $ttlSeconds): string
    {
        $now = time();
        $header = ['alg' => 'HS256', 'typ' => 'JWT'];
        $payload = array_merge($claims, [
            'iat' => $now,
            'exp' => $now + $ttlSeconds,
        ]);

        $h64 = self::base64UrlEncode((string)json_encode($header));
        $p64 = self::base64UrlEncode((string)json_encode($payload));
        $sig = hash_hmac('sha256', $h64 . '.' . $p64, $secret, true);
        $s64 = self::base64UrlEncode($sig);

        return $h64 . '.' . $p64 . '.' . $s64;
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function decode(string $token, string $secret): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }
        [$h64, $p64, $s64] = $parts;
        $expected = self::base64UrlEncode(hash_hmac('sha256', $h64 . '.' . $p64, $secret, true));
        if (!hash_equals($expected, $s64)) {
            return null;
        }

        $payloadJson = self::base64UrlDecode($p64);
        $payload = json_decode($payloadJson, true);
        if (!is_array($payload)) {
            return null;
        }
        if (isset($payload['exp']) && time() > (int)$payload['exp']) {
            return null;
        }

        return $payload;
    }
}
