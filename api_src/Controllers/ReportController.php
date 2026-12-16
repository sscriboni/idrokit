<?php
declare(strict_types=1);

/**
 * RF-06.4 — Generazione Report PDF tecnici con intestazione aziendale e disclaimer DM 37/08.
 */
final class ReportController
{
    /**
     * @param mixed $data
     * @return array<string, string>
     */
    private static function flattenData($data, string $prefix = ''): array
    {
        $out = [];
        if (!is_array($data)) {
            if ($prefix !== '') {
                $out[$prefix] = (string)$data;
            }
            return $out;
        }
        foreach ($data as $k => $v) {
            $label = $prefix !== '' ? ($prefix . '.' . (string)$k) : (string)$k;
            if (is_bool($v)) {
                $out[$label] = $v ? 'Si' : 'No';
            } elseif (is_scalar($v)) {
                $out[$label] = (string)$v;
            } elseif (is_array($v)) {
                if (count($v) === 0) {
                    $out[$label] = '-';
                } elseif (isset($v[0]) && is_array($v[0])) {
                    $out[$label] = count($v) . ' elementi / tratte';
                } else {
                    foreach (self::flattenData($v, $label) as $fk => $fv) {
                        $out[$fk] = $fv;
                    }
                }
            }
        }
        return $out;
    }

    public static function pdf(): void
    {
        $user = AuthMiddleware::requireUser();
        $body = Response::readJsonBody();

        $title = trim((string)($body['title'] ?? 'Scheda Tecnica di Calcolo'));
        $moduleType = trim((string)($body['module_type'] ?? 'generico'));
        $projectName = trim((string)($body['project_name'] ?? ''));
        $projectAddr = trim((string)($body['project_address'] ?? ''));
        $createdAt = trim((string)($body['created_at'] ?? gmdate('Y-m-d H:i:s')));

        $company = trim((string)($user['company_name'] ?? ''));
        if ($company === '') {
            $company = 'IdroKit — Report Tecnico';
        }
        $metaParts = array_filter([
            $user['vat_number'] !== '' ? 'P.IVA ' . $user['vat_number'] : '',
            $user['phone'] !== '' ? 'Tel. ' . $user['phone'] : '',
            (string)$user['email'],
        ]);
        $subtitle = implode('  |  ', $metaParts);

        $pdf = new SimplePdf();
        $pdf->addHeaderBanner($company, $subtitle);

        $pdf->addHeading('Scheda di Calcolo Termoidraulico');
        $pdf->addParagraph($title, 11, true);
        $pdf->addKeyValue('Modulo', $moduleType);
        $pdf->addKeyValue('Data', $createdAt);
        if ($projectName !== '') {
            $pdf->addKeyValue('Cantiere / Cliente', $projectName);
        }
        if ($projectAddr !== '') {
            $pdf->addKeyValue('Indirizzo', $projectAddr);
        }

        if (isset($body['input_json']) && is_array($body['input_json'])) {
            $pdf->addHeading('Parametri di Ingresso');
            foreach (self::flattenData($body['input_json']) as $k => $v) {
                $pdf->addKeyValue($k, $v);
            }
        }

        if (isset($body['output_json']) && is_array($body['output_json'])) {
            $pdf->addHeading('Risultati del Calcolo');
            foreach (self::flattenData($body['output_json']) as $k => $v) {
                if ($k === 'valid') {
                    continue;
                }
                $pdf->addKeyValue($k, $v);
            }
        }

        $pdf->addHeading('Avviso Legale (DM 37/08)');
        $pdf->addParagraph(
            'Documento generato con IdroKit quale strumento di supporto operativo da cantiere. '
            . 'Non sostituisce le verifiche strumentali ne il progetto redatto da professionista abilitato '
            . 'nei casi previsti dalla normativa vigente (es. DM 37/08, UNI 7129, UNI 11137, UNI 9182).',
            8.5,
            false
        );

        $binary = $pdf->output();
        $safeFile = preg_replace('/[^a-zA-Z0-9_\-]/', '_', $moduleType) ?: 'report';

        http_response_code(200);
        header('Content-Type: application/pdf');
        header('Content-Disposition: attachment; filename="idrokit-' . $safeFile . '.pdf"');
        header('Content-Length: ' . strlen($binary));
        echo $binary;
        exit;
    }
}
