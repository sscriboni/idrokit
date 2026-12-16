<?php
declare(strict_types=1);

/**
 * RF-06.2 — Sincronizzazione bidirezionale cantieri e calcoli (IndexedDB <-> MySQL)
 * con risoluzione conflitti last-write-wins su updated_at (UTC).
 */
final class SyncController
{
    private static function toMysqlDatetime(?string $iso): ?string
    {
        if ($iso === null || trim($iso) === '') {
            return null;
        }
        $ts = strtotime($iso);
        if ($ts === false) {
            return null;
        }
        return gmdate('Y-m-d H:i:s', $ts);
    }

    private static function toIsoUtc(?string $mysqlDt): ?string
    {
        if ($mysqlDt === null || trim($mysqlDt) === '') {
            return null;
        }
        $ts = strtotime($mysqlDt . ' UTC');
        return $ts === false ? null : gmdate('Y-m-d\TH:i:s\Z', $ts);
    }

    public static function handle(): void
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int)$user['id'];
        $body = Response::readJsonBody();

        $lastSyncMysql = self::toMysqlDatetime(isset($body['last_sync_at']) ? (string)$body['last_sync_at'] : null);
        $incomingProjects = isset($body['projects']) && is_array($body['projects']) ? $body['projects'] : [];
        $incomingCalcs = isset($body['calculations']) && is_array($body['calculations']) ? $body['calculations'] : [];

        $pdo = Database::pdo();
        $tProjects = Database::table('projects');
        $tCalcs = Database::table('calculations');
        $pdo->beginTransaction();

        try {
            // 1. Upsert projects (last-write-wins)
            $selProj = $pdo->prepare(
                "SELECT id, updated_at FROM {$tProjects} WHERE user_id = :uid AND client_uuid = :uuid LIMIT 1"
            );
            $insProj = $pdo->prepare(
                "INSERT INTO {$tProjects} (client_uuid, user_id, customer_name, address, notes, updated_at, deleted_at)
                 VALUES (:uuid, :uid, :name, :addr, :notes, :upd, :del)"
            );
            $updProj = $pdo->prepare(
                "UPDATE {$tProjects}
                 SET customer_name = :name, address = :addr, notes = :notes, updated_at = :upd, deleted_at = :del
                 WHERE id = :id"
            );

            foreach ($incomingProjects as $p) {
                if (!is_array($p) || empty($p['client_uuid'])) {
                    continue;
                }
                $uuid = substr(trim((string)$p['client_uuid']), 0, 36);
                $upd = self::toMysqlDatetime(isset($p['updated_at']) ? (string)$p['updated_at'] : null) ?: gmdate('Y-m-d H:i:s');
                $del = self::toMysqlDatetime(isset($p['deleted_at']) ? (string)$p['deleted_at'] : null);
                $name = mb_substr(trim((string)($p['customer_name'] ?? 'Cantiere')), 0, 180);
                $addr = mb_substr(trim((string)($p['address'] ?? '')), 0, 255);
                $notes = isset($p['notes']) ? (string)$p['notes'] : null;

                $selProj->execute([':uid' => $userId, ':uuid' => $uuid]);
                $existing = $selProj->fetch();

                if (!$existing) {
                    $insProj->execute([
                        ':uuid' => $uuid,
                        ':uid' => $userId,
                        ':name' => $name,
                        ':addr' => $addr,
                        ':notes' => $notes,
                        ':upd' => $upd,
                        ':del' => $del,
                    ]);
                } elseif ($upd >= (string)$existing['updated_at']) {
                    $updProj->execute([
                        ':name' => $name,
                        ':addr' => $addr,
                        ':notes' => $notes,
                        ':upd' => $upd,
                        ':del' => $del,
                        ':id' => (int)$existing['id'],
                    ]);
                }
            }

            // Mappa client_uuid -> id per associare i calcoli ai cantieri
            $projIdStmt = $pdo->prepare("SELECT id, client_uuid FROM {$tProjects} WHERE user_id = :uid");
            $projIdStmt->execute([':uid' => $userId]);
            $uuidToProjectId = [];
            $projectIdToUuid = [];
            foreach ($projIdStmt->fetchAll() as $row) {
                $uuidToProjectId[(string)$row['client_uuid']] = (int)$row['id'];
                $projectIdToUuid[(int)$row['id']] = (string)$row['client_uuid'];
            }

            // 2. Upsert calculations (last-write-wins)
            $selCalc = $pdo->prepare(
                "SELECT id, updated_at FROM {$tCalcs} WHERE user_id = :uid AND client_uuid = :uuid LIMIT 1"
            );
            $insCalc = $pdo->prepare(
                "INSERT INTO {$tCalcs} (client_uuid, user_id, project_id, module_type, title, input_json, output_json, updated_at)
                 VALUES (:uuid, :uid, :pid, :mtype, :title, :injson, :outjson, :upd)"
            );
            $updCalc = $pdo->prepare(
                "UPDATE {$tCalcs}
                 SET project_id = :pid, module_type = :mtype, title = :title, input_json = :injson, output_json = :outjson, updated_at = :upd
                 WHERE id = :id"
            );

            foreach ($incomingCalcs as $c) {
                if (!is_array($c) || empty($c['client_uuid'])) {
                    continue;
                }
                $uuid = substr(trim((string)$c['client_uuid']), 0, 36);
                $upd = self::toMysqlDatetime(isset($c['updated_at']) ? (string)$c['updated_at'] : null) ?: gmdate('Y-m-d H:i:s');
                $projUuid = isset($c['project_uuid']) ? (string)$c['project_uuid'] : '';
                $projId = ($projUuid !== '' && isset($uuidToProjectId[$projUuid])) ? $uuidToProjectId[$projUuid] : null;
                $mtype = substr(trim((string)($c['module_type'] ?? 'generic')), 0, 64);
                $title = mb_substr(trim((string)($c['title'] ?? $mtype)), 0, 220);
                $inJson = json_encode($c['input_json'] ?? new stdClass(), JSON_UNESCAPED_UNICODE);
                $outJson = json_encode($c['output_json'] ?? new stdClass(), JSON_UNESCAPED_UNICODE);

                $selCalc->execute([':uid' => $userId, ':uuid' => $uuid]);
                $existing = $selCalc->fetch();

                if (!$existing) {
                    $insCalc->execute([
                        ':uuid' => $uuid,
                        ':uid' => $userId,
                        ':pid' => $projId,
                        ':mtype' => $mtype,
                        ':title' => $title,
                        ':injson' => $inJson,
                        ':outjson' => $outJson,
                        ':upd' => $upd,
                    ]);
                } elseif ($upd >= (string)$existing['updated_at']) {
                    $updCalc->execute([
                        ':pid' => $projId,
                        ':mtype' => $mtype,
                        ':title' => $title,
                        ':injson' => $inJson,
                        ':outjson' => $outJson,
                        ':upd' => $upd,
                        ':id' => (int)$existing['id'],
                    ]);
                }
            }

            $pdo->commit();

            // 3. Restituisci gli aggiornamenti server successivi a last_sync_at
            if ($lastSyncMysql !== null) {
                $pOutStmt = $pdo->prepare(
                    "SELECT client_uuid, customer_name, address, notes, updated_at, deleted_at
                     FROM {$tProjects} WHERE user_id = :uid AND updated_at > :since"
                );
                $pOutStmt->execute([':uid' => $userId, ':since' => $lastSyncMysql]);

                $cOutStmt = $pdo->prepare(
                    "SELECT client_uuid, project_id, module_type, title, input_json, output_json, updated_at
                     FROM {$tCalcs} WHERE user_id = :uid AND updated_at > :since"
                );
                $cOutStmt->execute([':uid' => $userId, ':since' => $lastSyncMysql]);
            } else {
                $pOutStmt = $pdo->prepare(
                    "SELECT client_uuid, customer_name, address, notes, updated_at, deleted_at
                     FROM {$tProjects} WHERE user_id = :uid"
                );
                $pOutStmt->execute([':uid' => $userId]);

                $cOutStmt = $pdo->prepare(
                    "SELECT client_uuid, project_id, module_type, title, input_json, output_json, updated_at
                     FROM {$tCalcs} WHERE user_id = :uid"
                );
                $cOutStmt->execute([':uid' => $userId]);
            }

            $serverProjects = [];
            foreach ($pOutStmt->fetchAll() as $row) {
                $serverProjects[] = [
                    'client_uuid' => (string)$row['client_uuid'],
                    'customer_name' => (string)$row['customer_name'],
                    'address' => (string)$row['address'],
                    'notes' => (string)($row['notes'] ?? ''),
                    'updated_at' => self::toIsoUtc((string)$row['updated_at']),
                    'deleted_at' => self::toIsoUtc($row['deleted_at'] !== null ? (string)$row['deleted_at'] : null),
                ];
            }

            $serverCalculations = [];
            foreach ($cOutStmt->fetchAll() as $row) {
                $pid = $row['project_id'] !== null ? (int)$row['project_id'] : null;
                $serverCalculations[] = [
                    'client_uuid' => (string)$row['client_uuid'],
                    'project_uuid' => ($pid !== null && isset($projectIdToUuid[$pid])) ? $projectIdToUuid[$pid] : null,
                    'module_type' => (string)$row['module_type'],
                    'title' => (string)$row['title'],
                    'input_json' => json_decode((string)$row['input_json'], true),
                    'output_json' => json_decode((string)$row['output_json'], true),
                    'updated_at' => self::toIsoUtc((string)$row['updated_at']),
                ];
            }

            Response::json([
                'ok' => true,
                'server_time' => gmdate('Y-m-d\TH:i:s\Z'),
                'projects' => $serverProjects,
                'calculations' => $serverCalculations,
            ]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }
}
