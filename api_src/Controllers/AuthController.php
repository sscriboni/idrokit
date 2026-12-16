<?php
declare(strict_types=1);

final class AuthController
{
    private static function countMonthlyAiUsage(int $userId): int
    {
        $pdo = Database::pdo();
        $tAiLog = Database::table('ai_requests_log');
        $stmt = $pdo->prepare(
            "SELECT COUNT(*) FROM {$tAiLog}
             WHERE user_id = :uid AND created_at >= DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-01 00:00:00')"
        );
        $stmt->execute([':uid' => $userId]);
        return (int)$stmt->fetchColumn();
    }

    /**
     * @param array<string, mixed> $user
     * @return array<string, mixed>
     */
    private static function formatUser(array $user): array
    {
        $uid = (int)$user['id'];
        return [
            'id' => $uid,
            'email' => (string)$user['email'],
            'company_name' => (string)($user['company_name'] ?? ''),
            'vat_number' => (string)($user['vat_number'] ?? ''),
            'phone' => (string)($user['phone'] ?? ''),
            'ai_quota_monthly' => (int)($user['ai_quota_monthly'] ?? 50),
            'ai_used_month' => self::countMonthlyAiUsage($uid),
        ];
    }

    public static function register(): void
    {
        $body = Response::readJsonBody();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');
        $companyName = trim((string)($body['company_name'] ?? ''));

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('invalid_email', 'Inserisci un indirizzo email valido.', 422);
        }
        if (strlen($password) < 8) {
            Response::error('weak_password', 'La password deve contenere almeno 8 caratteri.', 422);
        }

        $pdo = Database::pdo();
        $tUsers = Database::table('users');
        $check = $pdo->prepare("SELECT id FROM {$tUsers} WHERE email = :email LIMIT 1");
        $check->execute([':email' => $email]);
        if ($check->fetch()) {
            Response::error('email_exists', 'Esiste già un account con questa email.', 409);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $defaultQuota = (int)Config::get('gemini', 'default_monthly_quota', 50);

        $stmt = $pdo->prepare(
            "INSERT INTO {$tUsers} (email, password_hash, company_name, ai_quota_monthly)
             VALUES (:email, :hash, :company, :quota)"
        );
        $stmt->execute([
            ':email' => $email,
            ':hash' => $hash,
            ':company' => mb_substr($companyName, 0, 180),
            ':quota' => $defaultQuota,
        ]);

        $userId = (int)$pdo->lastInsertId();
        $secret = (string)Config::get('auth', 'jwt_secret', '');
        $ttl = (int)Config::get('auth', 'jwt_ttl_seconds', 2592000);
        $token = Jwt::encode(['sub' => $userId, 'email' => $email], $secret, $ttl);

        Response::json([
            'ok' => true,
            'token' => $token,
            'user' => [
                'id' => $userId,
                'email' => $email,
                'company_name' => mb_substr($companyName, 0, 180),
                'vat_number' => '',
                'phone' => '',
                'ai_quota_monthly' => $defaultQuota,
                'ai_used_month' => 0,
            ],
        ], 201);
    }

    public static function login(): void
    {
        $body = Response::readJsonBody();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');

        if ($email === '' || $password === '') {
            Response::error('missing_credentials', 'Inserisci email e password.', 422);
        }

        $pdo = Database::pdo();
        $tUsers = Database::table('users');
        $stmt = $pdo->prepare(
            "SELECT id, email, password_hash, company_name, vat_number, phone, ai_quota_monthly
             FROM {$tUsers} WHERE email = :email LIMIT 1"
        );
        $stmt->execute([':email' => $email]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, (string)$user['password_hash'])) {
            Response::error('invalid_credentials', 'Email o password non corretti.', 401);
        }

        $secret = (string)Config::get('auth', 'jwt_secret', '');
        $ttl = (int)Config::get('auth', 'jwt_ttl_seconds', 2592000);
        $token = Jwt::encode(['sub' => (int)$user['id'], 'email' => (string)$user['email']], $secret, $ttl);

        Response::json([
            'ok' => true,
            'token' => $token,
            'user' => self::formatUser($user),
        ]);
    }

    public static function me(): void
    {
        $user = AuthMiddleware::requireUser();
        Response::json([
            'ok' => true,
            'user' => self::formatUser($user),
        ]);
    }

    public static function updateProfile(): void
    {
        $user = AuthMiddleware::requireUser();
        $body = Response::readJsonBody();

        $companyName = mb_substr(trim((string)($body['company_name'] ?? $user['company_name'] ?? '')), 0, 180);
        $vatNumber = mb_substr(trim((string)($body['vat_number'] ?? $user['vat_number'] ?? '')), 0, 32);
        $phone = mb_substr(trim((string)($body['phone'] ?? $user['phone'] ?? '')), 0, 40);

        $pdo = Database::pdo();
        $tUsers = Database::table('users');
        $stmt = $pdo->prepare(
            "UPDATE {$tUsers} SET company_name = :company, vat_number = :vat, phone = :phone WHERE id = :id"
        );
        $stmt->execute([
            ':company' => $companyName,
            ':vat' => $vatNumber,
            ':phone' => $phone,
            ':id' => (int)$user['id'],
        ]);

        $user['company_name'] = $companyName;
        $user['vat_number'] = $vatNumber;
        $user['phone'] = $phone;

        Response::json([
            'ok' => true,
            'user' => self::formatUser($user),
        ]);
    }
}
