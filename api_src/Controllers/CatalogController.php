<?php
declare(strict_types=1);

/**
 * RF-06.3 — Cataloghi e tabelle normative centralizzate in formato JSON versionato.
 * Legge dalla tabella MySQL `catalog_versions` con fallback sui dataset predefiniti.
 */
final class CatalogController
{
    /**
     * @return array<string, array{version: string, updated_at: string, payload: array<string, mixed>}>
     */
    private static function defaultCatalogs(): array
    {
        return [
            'climatic_zones_it' => [
                'version' => '1.0.0',
                'updated_at' => '2026-01-01T00:00:00Z',
                'payload' => [
                    'zones' => [
                        ['zone' => 'A', 'gg_max' => 600, 'hours_day' => 6, 'examples' => ['Lampedusa', 'Porto Empedocle']],
                        ['zone' => 'B', 'gg_max' => 900, 'hours_day' => 8, 'examples' => ['Palermo', 'Catania', 'Reggio Calabria']],
                        ['zone' => 'C', 'gg_max' => 1400, 'hours_day' => 10, 'examples' => ['Napoli', 'Bari', 'Cagliari', 'Salerno']],
                        ['zone' => 'D', 'gg_max' => 2100, 'hours_day' => 12, 'examples' => ['Roma', 'Firenze', 'Genova', 'Ancona']],
                        ['zone' => 'E', 'gg_max' => 3000, 'hours_day' => 14, 'examples' => ['Milano', 'Torino', 'Bologna', 'Venezia', 'Verona']],
                        ['zone' => 'F', 'gg_max' => 9999, 'hours_day' => 24, 'examples' => ['Belluno', 'Cuneo', 'Trento', 'Aosta']],
                    ],
                ],
            ],
            'uni9182_uc' => [
                'version' => '1.0.0',
                'updated_at' => '2026-01-01T00:00:00Z',
                'payload' => [
                    'fixtures' => [
                        ['key' => 'wc_cassetta', 'label' => 'WC con cassetta', 'uc' => 1.5],
                        ['key' => 'lavabo', 'label' => 'Lavabo', 'uc' => 1.0],
                        ['key' => 'bidet', 'label' => 'Bidet', 'uc' => 1.0],
                        ['key' => 'doccia', 'label' => 'Doccia', 'uc' => 2.0],
                        ['key' => 'vasca', 'label' => 'Vasca da bagno', 'uc' => 2.5],
                        ['key' => 'lavello', 'label' => 'Lavello cucina', 'uc' => 2.0],
                        ['key' => 'lavatrice', 'label' => 'Lavatrice', 'uc' => 2.0],
                        ['key' => 'lavastoviglie', 'label' => 'Lavastoviglie', 'uc' => 1.5],
                    ],
                ],
            ],
            'uni12056_du' => [
                'version' => '1.0.0',
                'updated_at' => '2026-01-01T00:00:00Z',
                'payload' => [
                    'fixtures' => [
                        ['key' => 'wc', 'label' => 'WC (cassetta 6-9 L)', 'du' => 2.0],
                        ['key' => 'lavabo', 'label' => 'Lavabo / Bidet', 'du' => 0.5],
                        ['key' => 'doccia', 'label' => 'Doccia', 'du' => 0.6],
                        ['key' => 'vasca', 'label' => 'Vasca da bagno', 'du' => 0.8],
                        ['key' => 'lavello', 'label' => 'Lavello cucina', 'du' => 0.8],
                        ['key' => 'lavatrice', 'label' => 'Lavatrice / Lavastoviglie', 'du' => 0.8],
                    ],
                ],
            ],
        ];
    }

    public static function manifest(): void
    {
        $catalogs = [];
        $tCatalogs = Database::table('catalog_versions');
        try {
            $stmt = Database::pdo()->query("SELECT catalog_key, version, updated_at FROM {$tCatalogs} ORDER BY catalog_key");
            $rows = $stmt ? $stmt->fetchAll() : [];
            foreach ($rows as $row) {
                $catalogs[] = [
                    'catalog_key' => (string)$row['catalog_key'],
                    'version' => (string)$row['version'],
                    'updated_at' => (string)$row['updated_at'],
                ];
            }
        } catch (Throwable $e) {
            // Fallback silenzioso ai cataloghi integrati se DB non pronto
        }

        if (count($catalogs) === 0) {
            foreach (self::defaultCatalogs() as $key => $item) {
                $catalogs[] = [
                    'catalog_key' => $key,
                    'version' => $item['version'],
                    'updated_at' => $item['updated_at'],
                ];
            }
        }

        Response::json([
            'ok' => true,
            'catalogs' => $catalogs,
        ]);
    }

    public static function getByKey(string $key): void
    {
        $safeKey = preg_replace('/[^a-zA-Z0-9_\-]/', '', $key);
        if ($safeKey === '') {
            Response::error('invalid_catalog_key', 'Chiave catalogo non valida.', 400);
        }

        $tCatalogs = Database::table('catalog_versions');
        try {
            $stmt = Database::pdo()->prepare(
                "SELECT catalog_key, version, payload_json, updated_at FROM {$tCatalogs} WHERE catalog_key = :k LIMIT 1"
            );
            $stmt->execute([':k' => $safeKey]);
            $row = $stmt->fetch();
            if ($row) {
                Response::json([
                    'ok' => true,
                    'catalog_key' => (string)$row['catalog_key'],
                    'version' => (string)$row['version'],
                    'updated_at' => (string)$row['updated_at'],
                    'payload' => json_decode((string)$row['payload_json'], true),
                ]);
            }
        } catch (Throwable $e) {
            // Fallback ai default
        }

        $defaults = self::defaultCatalogs();
        if (isset($defaults[$safeKey])) {
            Response::json([
                'ok' => true,
                'catalog_key' => $safeKey,
                'version' => $defaults[$safeKey]['version'],
                'updated_at' => $defaults[$safeKey]['updated_at'],
                'payload' => $defaults[$safeKey]['payload'],
            ]);
        }

        Response::error('catalog_not_found', 'Catalogo non trovato.', 404);
    }
}
