<?php
declare(strict_types=1);

final class AuthMiddleware
{
    public static function getBearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if ($header === '' && function_exists('apache_request_headers')) {
            $headers = apache_request_headers();
            if (isset($headers['Authorization'])) {
                $header = (string)$headers['Authorization'];
            } elseif (isset($headers['authorization'])) {
                $header = (string)$headers['authorization'];
            }
        }
        if (preg_match('/Bearer\s+(.+)$/i', $header, $matches)) {
            return trim($matches[1]);
        }
        return null;
    }

    /**
     * @return array<string, mixed>
     */
    public static function requireUser(): array
    {
        $token = self::getBearerToken();
        if ($token === null) {
            Response::error('unauthorized', 'Autenticazione richiesta.', 401);
        }

        $secret = (string)Config::get('auth', 'jwt_secret', '');
        $claims = Jwt::decode($token, $secret);
        if ($claims === null || !isset($claims['sub'])) {
            Response::error('invalid_token', 'Sessione scaduta o token non valido.', 401);
        }

        $pdo = Database::pdo();
        $tUsers = Database::table('users');
        $stmt = $pdo->prepare(
            "SELECT id, email, company_name, vat_number, phone, ai_quota_monthly, created_at
             FROM {$tUsers} WHERE id = :id LIMIT 1"
        );
        $stmt->execute([':id' => (int)$claims['sub']]);
        $user = $stmt->fetch();

        if (!$user) {
            Response::error('user_not_found', 'Utente non trovato.', 401);
        }

        return $user;
    }
}
