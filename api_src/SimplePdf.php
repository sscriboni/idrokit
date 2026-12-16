<?php
declare(strict_types=1);

/**
 * Generatore PDF 1.4 puro PHP (zero dipendenze Composer / Dompdf).
 * Produce schede tecniche A4 pulite e compatibili con tutti i lettori PDF / WhatsApp / Email.
 */
final class SimplePdf
{
    /** @var array<int, string> */
    private $pages = [];
    /** @var string */
    private $current = '';
    /** @var float */
    private $y = 800.0;

    public function __construct()
    {
        $this->addPage();
    }

    private static function toWinAnsi(string $text): string
    {
        $replacements = [
            '—' => '-',
            '–' => '-',
            '•' => '-',
            '≥' => '>=',
            '≤' => '<=',
            'Δ' => 'Delta ',
            'Ø' => 'Diam. ',
            '³' => '3',
            '²' => '2',
            '€' => 'EUR',
            '→' => '->',
            '“' => '"',
            '”' => '"',
            '’' => "'",
        ];
        $text = strtr($text, $replacements);
        if (function_exists('iconv')) {
            $conv = @iconv('UTF-8', 'Windows-1252//TRANSLIT', $text);
            if ($conv !== false) {
                $text = $conv;
            }
        }
        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $text);
    }

    public function addPage(): void
    {
        if ($this->current !== '') {
            $this->pages[] = $this->current;
        }
        $this->current = '';
        $this->y = 800.0;
    }

    private function ensureSpace(float $needed): void
    {
        if ($this->y - $needed < 55.0) {
            $this->addPage();
        }
    }

    public function addHeaderBanner(string $company, string $subtitle): void
    {
        // Barra blu tecnica in alto (A4: 595 x 842 pt)
        $this->current .= "0.043 0.369 0.843 rg 0 778 595 64 re f\n";
        $this->current .= "1 1 1 rg BT /F2 16 Tf 40 812 Td (" . self::toWinAnsi($company) . ") Tj ET\n";
        $this->current .= "0.88 0.93 1 rg BT /F1 9 Tf 40 794 Td (" . self::toWinAnsi($subtitle) . ") Tj ET\n";
        $this->current .= "0 0 0 rg\n";
        $this->y = 755.0;
    }

    public function addHeading(string $text): void
    {
        $this->ensureSpace(26.0);
        $this->y -= 6.0;
        $this->current .= "0.043 0.369 0.843 rg BT /F2 12 Tf 40 {$this->y} Td (" . self::toWinAnsi($text) . ") Tj ET\n";
        $lineY = $this->y - 4.0;
        $this->current .= "0.78 0.84 0.91 RG 0.8 w 40 {$lineY} m 555 {$lineY} l S 0 0 0 rg\n";
        $this->y -= 18.0;
    }

    public function addParagraph(string $text, int $fontSize = 10, bool $bold = false): void
    {
        $font = $bold ? '/F2' : '/F1';
        $maxChars = (int)floor(515 / ($fontSize * 0.54));
        $wrapped = wordwrap($text, max(30, $maxChars), "\n", true);
        $lines = explode("\n", $wrapped);
        $leading = $fontSize + 4.5;

        foreach ($lines as $line) {
            $this->ensureSpace($leading);
            $this->current .= "BT {$font} {$fontSize} Tf 40 {$this->y} Td (" . self::toWinAnsi($line) . ") Tj ET\n";
            $this->y -= $leading;
        }
        $this->y -= 3.0;
    }

    public function addKeyValue(string $key, string $value): void
    {
        $this->ensureSpace(16.0);
        $k = self::toWinAnsi(mb_substr($key, 0, 34));
        $v = self::toWinAnsi(mb_substr($value, 0, 68));
        $this->current .= "BT /F2 9.5 Tf 44 {$this->y} Td ({$k}:) Tj ET\n";
        $this->current .= "BT /F1 9.5 Tf 220 {$this->y} Td ({$v}) Tj ET\n";
        $this->y -= 14.5;
    }

    public function output(): string
    {
        if ($this->current !== '') {
            $this->pages[] = $this->current;
            $this->current = '';
        }

        $objects = [];
        $objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
        $objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
        $objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

        $pageIds = [];
        $nextId = 5;
        foreach ($this->pages as $stream) {
            $contentId = $nextId++;
            $pageId = $nextId++;
            $len = strlen($stream);
            $objects[$contentId] = "<< /Length {$len} >>\nstream\n{$stream}endstream";
            $objects[$pageId] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {$contentId} 0 R >>";
            $pageIds[] = "{$pageId} 0 R";
        }

        $kids = implode(' ', $pageIds);
        $count = count($pageIds);
        $objects[2] = "<< /Type /Pages /Kids [ {$kids} ] /Count {$count} >>";

        ksort($objects);
        $pdf = "%PDF-1.4\n";
        $offsets = [0];
        foreach ($objects as $id => $body) {
            $offsets[$id] = strlen($pdf);
            $pdf .= "{$id} 0 obj\n{$body}\nendobj\n";
        }

        $xrefPos = strlen($pdf);
        $totalObjs = count($objects) + 1;
        $pdf .= "xref\n0 {$totalObjs}\n0000000000 65535 f \n";
        for ($i = 1; $i < $totalObjs; $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }

        $pdf .= "trailer\n<< /Size {$totalObjs} /Root 1 0 R >>\nstartxref\n{$xrefPos}\n%%EOF\n";
        return $pdf;
    }
}
