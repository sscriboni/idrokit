<?php
declare(strict_types=1);

final class AiController
{
    private const SYSTEM_PROMPT = <<<'PROMPT'
Sei IdroKit AI, un assistente tecnico verticale per idraulici, installatori termoidraulici e manutentori operanti in Italia.
Regole obbligatorie:
1. Rispondi in italiano, in modo pratico, sintetico e orientato al lavoro da cantiere (elenchi puntati chiari, unità di misura SI/tecniche italiane).
2. Fai riferimento alle principali norme tecniche italiane (UNI 7129, UNI 11137, UNI 9182, UNI EN 12056, EN 442, DM 37/08) quando pertinente, senza inventare articoli o valori incerti.
3. Se mancano dati essenziali per una risposta sicura (es. tipo gas, pressione, materiale, potenze), chiedili chiaramente.
4. Concludi sempre con una breve nota di sicurezza: le indicazioni sono di supporto operativo e non sostituiscono le verifiche strumentali né il progetto di un professionista abilitato (DM 37/08).
PROMPT;

    public static function ask(): void
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int)$user['id'];
        $monthlyQuota = (int)($user['ai_quota_monthly'] ?? Config::get('gemini', 'default_monthly_quota', 50));
        $hourlyLimit = (int)Config::get('gemini', 'hourly_rate_limit', 10);

        $apiKey = (string)Config::get('gemini', 'api_key', '');
        if ($apiKey === '') {
            Response::error('ai_not_configured', 'Chiave API Google Gemini non configurata sul server.', 503);
        }

        $body = Response::readJsonBody();
        $prompt = trim((string)($body['prompt'] ?? ''));
        $context = isset($body['context']) && is_string($body['context']) ? trim($body['context']) : '';
        $projectId = isset($body['project_id']) && is_numeric($body['project_id']) ? (int)$body['project_id'] : null;

        if ($prompt === '') {
            Response::error('empty_prompt', 'Inserisci una domanda tecnica.', 422);
        }
        if (mb_strlen($prompt) > 3000) {
            Response::error('prompt_too_long', 'La domanda supera il limite massimo di 3000 caratteri.', 422);
        }

        $pdo = Database::pdo();
        $tAiLog = Database::table('ai_requests_log');

        // 1. Controllo rate limit orario
        $stmtHour = $pdo->prepare(
            "SELECT COUNT(*) FROM {$tAiLog}
             WHERE user_id = :uid AND created_at >= (UTC_TIMESTAMP() - INTERVAL 1 HOUR)"
        );
        $stmtHour->execute([':uid' => $userId]);
        if ((int)$stmtHour->fetchColumn() >= $hourlyLimit) {
            Response::error('rate_limit_hourly', 'Hai raggiunto il limite orario di richieste AI. Riprova più tardi.', 429);
        }

        // 2. Controllo quota mensile
        $stmtMonth = $pdo->prepare(
            "SELECT COUNT(*) FROM {$tAiLog}
             WHERE user_id = :uid AND created_at >= DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-01 00:00:00')"
        );
        $stmtMonth->execute([':uid' => $userId]);
        $usedMonth = (int)$stmtMonth->fetchColumn();
        if ($usedMonth >= $monthlyQuota) {
            Response::error('quota_exceeded', 'Quota mensile richieste AI esaurita.', 429);
        }

        // 3. Preparazione richiesta Google Gemini REST API
        $model = (string)Config::get('gemini', 'model', 'gemini-2.5-flash');
        $timeout = (int)Config::get('gemini', 'timeout_seconds', 25);

        $userText = $context !== ''
            ? "Contesto calcolo tecnico:\n" . mb_substr($context, 0, 1500) . "\n\nDomanda:\n" . $prompt
            : $prompt;

        $payload = [
            'systemInstruction' => [
                'parts' => [['text' => self::SYSTEM_PROMPT]],
            ],
            'contents' => [
                [
                    'role' => 'user',
                    'parts' => [['text' => $userText]],
                ],
            ],
            'generationConfig' => [
                'temperature' => 0.3,
                'maxOutputTokens' => 1024,
            ],
        ];

        $endpoint = sprintf(
            'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s',
            rawurlencode($model),
            rawurlencode($apiKey)
        );

        $ch = curl_init($endpoint);
        if ($ch === false) {
            Response::error('curl_init_failed', 'Errore inizializzazione client HTTP sul server.', 500);
        }

        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_CONNECTTIMEOUT => 10,
        ]);

        $rawResponse = curl_exec($ch);
        $curlErrNo = curl_errno($ch);
        $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($curlErrNo !== 0 || $rawResponse === false) {
            if ($curlErrNo === CURLE_OPERATION_TIMEDOUT) {
                Response::error('ai_timeout', 'Timeout nella risposta da Google Gemini. Riprova.', 504);
            }
            Response::error('ai_network_error', 'Impossibile contattare il servizio Google Gemini.', 502);
        }

        $decoded = json_decode((string)$rawResponse, true);
        if ($httpCode < 200 || $httpCode >= 300 || !is_array($decoded)) {
            $upstreamMsg = isset($decoded['error']['message']) ? (string)$decoded['error']['message'] : 'Errore Gemini API.';
            Response::error('ai_upstream_error', 'Errore dal servizio AI: ' . $upstreamMsg, 502);
        }

        $answer = '';
        if (isset($decoded['candidates'][0]['content']['parts']) && is_array($decoded['candidates'][0]['content']['parts'])) {
            foreach ($decoded['candidates'][0]['content']['parts'] as $part) {
                if (isset($part['text'])) {
                    $answer .= (string)$part['text'];
                }
            }
        }
        $answer = trim($answer);
        if ($answer === '') {
            Response::error('ai_empty_response', 'Il modello AI non ha restituito testo utile.', 502);
        }

        $tokensIn = (int)($decoded['usageMetadata']['promptTokenCount'] ?? 0);
        $tokensOut = (int)($decoded['usageMetadata']['candidatesTokenCount'] ?? 0);

        // 4. Audit e tracciamento consumi su MySQL
        $logStmt = $pdo->prepare(
            "INSERT INTO {$tAiLog} (user_id, project_id, prompt_summary, model_used, tokens_in, tokens_out)
             VALUES (:uid, :pid, :summary, :model, :tin, :tout)"
        );
        $logStmt->execute([
            ':uid' => $userId,
            ':pid' => $projectId,
            ':summary' => mb_substr($prompt, 0, 240),
            ':model' => $model,
            ':tin' => $tokensIn,
            ':tout' => $tokensOut,
        ]);

        Response::json([
            'ok' => true,
            'model' => $model,
            'answer' => $answer,
            'usage' => [
                'tokens_in' => $tokensIn,
                'tokens_out' => $tokensOut,
            ],
            'quota_remaining' => max(0, $monthlyQuota - ($usedMonth + 1)),
        ]);
    }
}
