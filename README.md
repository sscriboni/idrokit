# IdroKit

**IdroKit** è una **Progressive Web App (PWA) Offline-First** progettata come strumento operativo quotidiano per idraulici, installatori termoidraulici e manutentori.

Pensata per l'utilizzo da smartphone in cantiere (cantine, locali tecnici, seminterrati o esterni sotto luce solare diretta), permette di eseguire calcoli di progettazione rapida, verifiche normative e conversioni tecniche **in totale assenza di connessione e senza obbligo di login**, affiancando servizi cloud opzionali su **backend PHP/MySQL** e un **assistente AI basato su Google Gemini** quando la rete è disponibile.

---

## Caratteristiche Principali

- **100% Offline-First e Installabile (Android & iOS):** grazie a Service Worker (`Cache-First`) e Web App Manifest, si installa sulla schermata Home e si avvia istantaneamente anche senza campo.
- **UX da Cantiere:** interfaccia mobile-first con comandi $\ge 48\text{ px}$, aggiornamento **live** durante la digitazione (senza dover premere "Calcola"), tastiera numerica con supporto automatico di **virgola e punto decimale**, **tema chiaro** ad alto contrasto (per esterni) e **tema scuro** (per locali tecnici).
- **Leggera e senza dipendenze pesanti:** frontend in **Vanilla HTML5 / CSS3 / JavaScript (ES Modules)** (zero build step) e backend REST in **PHP 8.x / MySQL** senza dipendenze Composer, pronto anche per shared hosting (Aruba, SiteGround, cPanel) con prefisso tabelle configurabile (`idrokit_`).

---

## Funzionalità dell'Applicazione

### 1. Moduli di Calcolo Offline (8 Moduli)

Tutti i calcolatori funzionano integralmente in locale, senza account e con possibilità di salvare i risultati in un cantiere o inviarli (senza dati personali) all'assistente AI:

1. **Convertitore & Tabella Diametri**
   - Conversione bidirezionale istantanea per **Potenza** (`kW` ↔ `kcal/h` ↔ `BTU/h`), **Pressione** (`bar` ↔ `mca` ↔ `mbar` ↔ `kPa` ↔ `Pa`) e **Portata** (`l/s` ↔ `l/min` ↔ `l/h` ↔ `m³/h`).
   - Tabella di equivalenza rapida da `3/8"` a `2"` (`DN` e diametri esterni/interni reali in mm) per **Acciaio**, **Rame**, **Multistrato** e **PPR**.
2. **Pendenze Scarichi & Offset 45°**
   - Calcolo del dislivello $\Delta H$ e dello spessore minimo di massetto necessario (dislivello + diametro esterno tubo + copertura).
   - Geometria offset tubazioni a 45° con lunghezza del tratto obliquo e quota netta di taglio sottraendo l'ingombro dei raccordi.
3. **Termotecnica & Climatizzazione**
   - **Fabbisogno termico volumetrico:** calcolo potenza da dimensioni del locale e coefficiente specifico (25–45 W/m³).
   - **Dimensionamento radiatori (EN 442):** ricalcolo della resa reale con correzione $\Delta T$, numero di elementi arrotondato per eccesso e resa effettiva totale.
   - **Stima climatizzazione (BTU/h):** calcolo del fabbisogno frigorifero per locale (cubatura, esposizione, vetrate, persone, carichi extra), conversione in $\text{kW}_f$ e suggerimento della taglia commerciale dello split.
4. **Portata Circuiti, Diametri & Vaso di Espansione**
   - **Portata circuiti e circolatori:** calcolo in `l/h`, `l/min`, `m³/h` da potenza termica e $\Delta T$ (con preset rapidi 5 / 10 / 15 °C).
   - **Diametro interno tubazioni:** calcolo del diametro minimo in base a portata e velocità massima consigliata (sanitario/riscaldamento) con proposta del tubo commerciale più adatto per materiale.
   - **Vaso di espansione chiuso (riscaldamento):** volume minimo nominale da contenuto d'acqua, temperatura massima, precarica, pressione massima e margine di sicurezza, con proposta della taglia commerciale standard.
5. **Volume Impianto, Dosaggio Chimico & Prova di Tenuta Gas (UNI 11137)**
   - Calcolo del contenuto d'acqua / volume interno su più tratte di diametro diverso.
   - Stima del dosaggio di **glicole/antigelo o inibitori** in litri in base alla percentuale richiesta.
   - **Prova di tenuta impianti gas (UNI 11137):** calcolo della dispersione oraria in `dm³/h` da volume interno, caduta di pressione al manometro ($\Delta p$) e durata prova, con esito immediato (**Idoneo**, **Idoneità temporanea**, **Non idoneo**) per **Metano** e **GPL**.
6. **Rete Gas Multi-Tratta (UNI 7129) & Ventilazione Locali**
   - Calcolo della caduta di pressione $\Delta p$ su una o più tratte con **formula di Renouard** (Metano limite 1,0 mbar, GPL limite 2,0 mbar), lunghezza virtuale configurabile ed evidenziazione della tratta più penalizzante.
   - Calcolo delle **aperture di ventilazione** (6 cm²/kW, minimo 100/200 cm²) con diametro equivalente del foro circolare e griglia standard consigliata.
7. **Impianto Idrico-Sanitario (UNI 9182), Pressione & Bollitore ACS**
   - **Unità di Carico (UC):** selezione rapida degli apparecchi sanitari, applicazione della curva di contemporaneità e calcolo della portata di punta e del diametro consigliato.
   - **Verifica pressione disponibile:** calcolo della pressione residua all'utenza sfavorita (pressione di rete meno dislivello geodetico, perdite distribuite e localizzate) con avviso sotto soglia.
   - **Bollitore ACS e vaso sanitario:** stima dell'accumulo in base a occupanti, bagni e profilo di utilizzo + dimensionamento vaso di espansione sanitario (3–6 bar).
8. **Scarichi (UNI EN 12056), Pluviali & Pavimento Radiante**
   - **Diametri di scarico:** somma Unità di Scarico (DU), portata $Q_{ww}$ e diametro commerciale consigliato.
   - **Pluviali:** portata meteorica da superficie del tetto e intensità di pioggia con numero minimo di pluviali.
   - **Pavimento radiante:** stima metri di tubo (serpentina + adduzioni), suddivisione automatica in numero di circuiti entro la lunghezza massima consigliata e contenuto d'acqua stimato.

---

### 2. Gestione Cantieri, Storico, Backup & Sync Cloud

- **Archivio locale su IndexedDB:** creazione rapida di cantieri/clienti e salvataggio dello storico dei calcoli anche completamente offline.
- **Portabilità e Backup JSON:** esportazione e re-importazione integrale di cantieri, calcoli e bozze AI in un file `.json`.
- **Sincronizzazione bidirezionale (Online, opzionale):** con un account attivo, cantieri e calcoli si sincronizzano automaticamente con il database MySQL al ripristino della rete (`POST /api/sync`, risoluzione conflitti *last-write-wins*).

---

### 3. Report PDF Tecnici & Cataloghi Versionati

- **Report PDF server-side (`POST /api/reports/pdf`):** genera direttamente un file PDF A4 scaricabile (senza dipendenze Composer/Dompdf) completo di **intestazione aziendale** dell'installatore (ragione sociale, P.IVA, contatti), parametri di ingresso, risultati del calcolo e disclaimer DM 37/08.
- **Fallback stampa offline:** stampa/salvataggio PDF locale dal browser (`@media print`) anche in assenza di rete.
- **Cataloghi tecnici versionati (`GET /api/catalogs/manifest`):** aggiornamento incrementale in cache locale delle tabelle tecniche (zone climatiche, UC, DU) solo quando cambia la versione sul server.

---

### 4. Assistente AI con Google Gemini (Online + Coda Offline)

- **Proxy sicuro lato server (`POST /api/ai/ask`):** la API Key di Google Gemini risiede esclusivamente sul backend PHP e non viene mai esposta al browser.
- **Supporto contestuale dai calcoli:** invio diretto dei soli dati tecnici del calcolo corrente (senza dati personali dei clienti) per verifiche di buon senso, consigli di posa o chiarimenti normativi (UNI 7129, UNI 11137, UNI 9182, ecc.).
- **Coda bozze offline:** se la rete è assente, le domande vengono salvate in locale e possono essere inviate al ripristino della connessione.
- **Controllo costi:** rate limit orario, quota mensile per utente configurabile su MySQL e registro consumi token (`idrokit_ai_requests_log`).

---

## Struttura del Progetto

```text
idro-kit/
├── public/                 # Webroot PWA + front-controller API
│   ├── index.html          # App Shell mobile-first
│   ├── manifest.webmanifest
│   ├── sw.js               # Service Worker Cache-First
│   ├── css/                # Design tokens (chiaro/scuro), layout, componenti
│   ├── icons/              # Icone PWA (SVG + PNG 180/192/512/maskable)
│   ├── js/
│   │   ├── calc/           # Motore di calcolo puro (ES Modules)
│   │   ├── storage/        # IndexedDB v2 + Backup JSON
│   │   ├── services/       # Client REST API e Sync bidirezionale
│   │   └── views/          # Viste UI di tutti i moduli
│   └── api/                # .htaccess + index.php (REST JSON)
├── api_src/                # Backend PHP (Database, JWT, SimplePdf, Controllers)
├── config/                 # config.example.php (config.php ignorato da git)
├── database/               # schema.sql + seed_catalogs.sql (prefisso idrokit_)
├── scripts/                # deploy_ftp.py (upload FTP/FTPS, sw.js per ultimo)
└── tests/                  # Suite unit test Node.js sul motore di calcolo
```

---

## Avvio Rapido in Locale & Test

```powershell
# 1. Esegui gli unit test sul motore di calcolo (Node.js built-in test runner)
node --test tests/calc.test.mjs tests/calc_phase2.test.mjs

# 2. Avvia la PWA in locale con il server PHP integrato
php -S localhost:8080 -t public
```

Apri `http://localhost:8080` nel browser.

---

## Deploy su Shared Hosting (PHP 8.x / MySQL)

1. **Database:** importa `database/schema.sql` e `database/seed_catalogs.sql` nel tuo database MySQL/MariaDB (tutte le tabelle usano il prefisso `idrokit_` per coesistere in sicurezza su database condivisi).
2. **Configurazione:** copia `config/config.example.php` in `config/config.php` e imposta credenziali DB, `jwt_secret` (chiave casuale di 32+ caratteri), `GEMINI_API_KEY` e `allowed_origin`.
3. **Upload via FTP/FTPS:** copia `ftp_config.example.json` in `ftp_config.json`, imposta i percorsi remoti e lancia:
   ```powershell
   python scripts/deploy_ftp.py --dry-run
   python scripts/deploy_ftp.py
   ```
4. **Verifica:** controlla `https://tuodominio.it/<percorso>/api/health` (`"ok": true`, `"database_connected": true`).

---

## Avviso Legale

IdroKit è uno **strumento di supporto operativo da cantiere**: i risultati dei calcoli e le risposte dell'assistente AI non sostituiscono le verifiche strumentali né la progettazione redatta da un professionista abilitato nei casi previsti dalla normativa vigente (es. **DM 37/08**, UNI 7129, UNI 11137, UNI 9182, UNI EN 12056).
