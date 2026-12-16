<?php
declare(strict_types=1);

/**
 * Front-controller REST JSON per IdroKit API (Fase 1 + Fase 2).
 * Compatibile con shared hosting Apache/PHP 7.4 - 8.4 (zero Composer).
 */

$candidates = [
    dirname(__DIR__, 2) . '/api_src',
    dirname(__DIR__) . '/api_src',
    dirname(__DIR__, 2) . '/idrokit_private/api_src',
    dirname(__DIR__, 3) . '/idrokit_private/api_src',
];
$srcDir = null;
foreach ($candidates as $dir) {
    if (is_dir($dir)) {
        $srcDir = $dir;
        break;
    }
}
if ($srcDir === null) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => 'missing_api_src', 'message' => 'Cartella api_src non trovata sul server.']);
    exit;
}
require_once $srcDir . '/Config.php';
require_once $srcDir . '/Response.php';
require_once $srcDir . '/Database.php';
require_once $srcDir . '/Jwt.php';
require_once $srcDir . '/SimplePdf.php';
require_once $srcDir . '/Middleware/AuthMiddleware.php';
require_once $srcDir . '/Controllers/HealthController.php';
require_once $srcDir . '/Controllers/AuthController.php';
require_once $srcDir . '/Controllers/AiController.php';
require_once $srcDir . '/Controllers/SyncController.php';
require_once $srcDir . '/Controllers/CatalogController.php';
require_once $srcDir . '/Controllers/ReportController.php';

Response::sendCorsHeaders();

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$requestUri = (string)($_SERVER['REQUEST_URI'] ?? '/');
$path = (string)parse_url($requestUri, PHP_URL_PATH);
$scriptDir = rtrim(str_replace('\\', '/', dirname((string)($_SERVER['SCRIPT_NAME'] ?? ''))), '/');

if ($scriptDir !== '' && strpos($path, $scriptDir) === 0) {
    $route = substr($path, strlen($scriptDir));
} else {
    $pos = strpos($path, '/api');
    $route = $pos !== false ? substr($path, $pos + 4) : $path;
}
$route = '/' . trim($route, '/');
if (strpos($route, '/index.php') === 0) {
    $route = '/' . trim(substr($route, 10), '/');
}

try {
    if ($method === 'GET' && ($route === '/' || $route === '/health')) {
        HealthController::handle();
    } elseif ($method === 'POST' && $route === '/auth/register') {
        AuthController::register();
    } elseif ($method === 'POST' && $route === '/auth/login') {
        AuthController::login();
    } elseif ($method === 'GET' && $route === '/auth/me') {
        AuthController::me();
    } elseif ($method === 'PUT' && $route === '/auth/profile') {
        AuthController::updateProfile();
    } elseif ($method === 'POST' && $route === '/ai/ask') {
        AiController::ask();
    } elseif ($method === 'POST' && $route === '/sync') {
        SyncController::handle();
    } elseif ($method === 'GET' && $route === '/catalogs/manifest') {
        CatalogController::manifest();
    } elseif ($method === 'GET' && preg_match('#^/catalogs/([a-zA-Z0-9_\-]+)$#', $route, $m)) {
        CatalogController::getByKey($m[1]);
    } elseif ($method === 'POST' && $route === '/reports/pdf') {
        ReportController::pdf();
    } else {
        Response::error('not_found', 'Endpoint non trovato: ' . $method . ' ' . $route, 404);
    }
} catch (PDOException $e) {
    Response::error('db_error', 'Errore database temporaneo. Verifica configurazione MySQL.', 500);
} catch (Throwable $e) {
    Response::error('server_error', 'Errore interno del server.', 500);
}
