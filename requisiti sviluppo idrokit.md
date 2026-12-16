# **Documento di Requisiti Software (SRS) — Web App PWA Termosanitaria**

## **1\. Panoramica e Obiettivi del Progetto**

### **1.1 Scopo**

Realizzare una **Progressive Web App (PWA)** progettata come strumento operativo quotidiano per idraulici, installatori termoidraulici e manutentori. L'applicazione consente di eseguire calcoli di progettazione rapida, verifiche da cantiere e conversioni tecniche **in totale assenza di connessione**, affiancando servizi avanzati su **backend PHP/MySQL** e un **assistente AI basato su Google Gemini** quando la rete è disponibile.

### **1.2 Contesto Operativo**

L'app viene utilizzata prevalentemente da smartphone in ambienti difficili (cantine, locali tecnici, seminterrati, cantieri all'aperto) caratterizzati da:

* Connettività mobile assente o intermittente.  
* Condizioni di scarsa illuminazione o forte luce solare diretta.  
* Utilizzo rapido con una sola mano durante sopralluoghi, preventivi o installazioni.

## **2\. Architettura Generale**

Il sistema adotta un modello **Offline-First** con sincronizzazione asincrona e servizi server-side opzionali.

| Livello | Tecnologia | Responsabilità principali |
| :---- | :---- | :---- |
| **Frontend (PWA)** | HTML5, CSS3, JavaScript (Vanilla o framework leggero), Service Worker, Web App Manifest, IndexedDB | Interfaccia mobile-first, esecuzione locale al 100% delle formule di calcolo, memorizzazione offline di cantieri e bozze, gestione coda di sincronizzazione. |
| **Backend API** | PHP 8.2+ (API REST JSON), MySQL 8.x / MariaDB (via PDO) | Autenticazione utenti, persistenza cloud di cantieri e calcoli, distribuzione di cataloghi tecnici versionati, generazione di report PDF, proxy sicuro verso Gemini API. |
| **Servizio AI** | Google Gemini API (REST via backend PHP) | Supporto tecnico/normativo contestuale, analisi multimodale (es. foto di targhette caldaie o schemi), assistenza alla redazione di note tecniche e diagnosi preliminari. |

### **Strategia di gestione connettività**

* **Modalità Offline:** tutti i calcolatori, le tabelle salvate in cache e lo storico locale dei cantieri restano pienamente operativi. Le funzioni online (generazione PDF server-side, sincronizzazione cloud, assistente Gemini) mostrano uno stato disabilitato chiaro con indicatore visivo di rete assente.  
* **Ripristino rete:** la PWA sincronizza automaticamente eventuali calcoli salvati in locale e verifica la presenza di versioni aggiornate dei cataloghi tecnici sul backend.

## **3\. Requisiti Funzionali (RF)**

### **RF-01 — Modulo Riscaldamento e Termotecnica (Offline)**

* **RF-01.1 Fabbisogno termico volumetrico:** calcolo rapido della potenza richiesta a partire da dimensioni del locale ($L\times P\times H$) e coefficiente termico specifico selezionabile (25–45 W/m³) in base a zona climatica, grado di isolamento ed esposizione.  
* **RF-01.2 Dimensionamento radiatori con correzione $\Delta T$:** ricalcolo della resa reale del singolo elemento rispetto al valore di catalogo a $\Delta T50$ (EN 442\) tramite formula ${\Phi }_{eff}={\Phi }_{50}\cdot (\Delta {T}_{eff}/50{)}^{n}$ con esponente $n$ configurabile (default $1.3$), restituendo il numero di elementi necessari (arrotondato per eccesso e con resa totale effettiva).  
* **RF-01.3 Portata circuiti e circolatori:** calcolo della portata in l/h e l/min da potenza termica e salto termico ($G=P\cdot 0.86/\Delta T$), con preset rapidi di $\Delta T$ (5 °C per pavimento radiante/PdC, 10–15 °C per radiatori).  
* **RF-01.4 Vaso di espansione chiuso (riscaldamento):** calcolo del volume nominale minimo ${V}_{n}$ in funzione del contenuto d'acqua dell'impianto (${V}_{i}$), temperatura massima / coefficiente di dilatazione ($e$), pressione di precarica (${P}_{i}$) e pressione massima di esercizio (${P}_{f}$), con opzione di margine di sicurezza e proposta della taglia commerciale standard.  
* **RF-01.5 Pavimento radiante:** stima della lunghezza totale del tubo per locale (superficie, passo di posa, tratti di adduzione) e suddivisione automatica in numero di circuiti nel rispetto della lunghezza massima consigliata (es. 100–120 m).

### **RF-02 — Modulo Impianto Idrico-Sanitario AFS / ACS (Offline)**

* **RF-02.1 Unità di Carico (UC) e portata di progetto (UNI 9182):** selezione rapida degli apparecchi sanitari con relative UC, calcolo della somma totale e applicazione della curva di contemporaneità per determinare la portata di punta.  
* **RF-02.2 Diametro interno tubazioni:** calcolo del diametro minimo $D=35.68\cdot \sqrt{Q/v}$ con preset di velocità massima consigliata (1.5–2.0 m/s sanitario, 0.5–1.0 m/s riscaldamento) e suggerimento del diametro commerciale più vicino per materiale selezionato.  
* **RF-02.3 Verifica pressione disponibile:** calcolo della pressione residua all'utenza sfavorita sottraendo alla pressione di rete il dislivello geodetico (1 bar ogni 10 m), le perdite di carico distribuite e una quota forfettaria o dettagliata per le perdite localizzate, con segnalazione visiva se la pressione scende sotto la soglia minima (1.5–2 bar).  
* **RF-02.4 Bollitore ACS e vaso sanitario:** stima del volume di accumulo ACS in base a occupanti/bagni/tipologia di utilizzo e dimensionamento del vaso di espansione sanitario per pressioni di esercizio 3–6 bar.

### **RF-03 — Modulo Scarichi e Acque Meteoriche (Offline)**

* **RF-03.1 Pendenza e ingombro nel massetto:** calcolo del dislivello \$\\Delta H \= L \\cdot (p\\% / 100)\$ e dello spessore minimo di massetto richiesto sommando il diametro esterno del tubo e l'eventuale copertura superiore.  
* **RF-03.2 Diametri di scarico (UNI EN 12056\) e pluviali:** scelta del diametro di scarico in base alle Unità di Scarico (DU) e calcolo della portata/diametro pluviali a partire dalla superficie in proiezione orizzontale del tetto e dall'intensità di pioggia locale (es. 0.03 l/s·m²).

### **RF-04 — Modulo Impianti Gas e Climatizzazione (Offline)**

* **RF-04.1 Perdita di carico rete gas (UNI 7129 — Formula di Renouard):** conversione da portata termica (kW) a portata volumetrica (m³/h) per metano e GPL, calcolo della caduta di pressione $\Delta p$ su tratta o serie di tratte con lunghezza virtuale ${L}_{eq}$ e verifica automatica del limite normativo (massimo 1 mbar metano, 2 mbar GPL).  
* **RF-04.2 Aperture di ventilazione locali:** calcolo della sezione netta del foro di aerazione ($6c{m}^{2}/kW$, minimo $100c{m}^{2}$) e conversione immediata nel diametro equivalente del foro circolare o nelle dimensioni di griglie rettangolari standard.  
* **RF-04.3 Prova di tenuta impianti gas (UNI 11137):** calcolo del volume interno della tubazione per tratte di diametro diverso, inserimento della caduta di pressione rilevata al manometro e del tempo di prova, calcolo della dispersione oraria in dm³/h ed esito immediato (idoneo / idoneità temporanea / non idoneo secondo le soglie normative per metano e GPL).  
* **RF-04.4 Stima climatizzazione (BTU/h):** calcolo del fabbisogno frigorifero per stanza considerando cubatura, esposizione, vetrate, numero di persone e carichi termici, con conversione immediata in kW frigoriferi e suggerimento della taglia commerciale dello split (es. 9000, 12000, 18000 BTU/h).

### **RF-05 — Modulo Utility da Cantiere e Conversioni Rapide (Offline)**

* **RF-05.1 Geometria e offset tubazioni a 45°:** calcolo della lunghezza del tratto obliquo ($Spostamento\times 1.414$) con campo opzionale per sottrarre l'ingombro dei raccordi e ottenere la quota esatta di taglio.  
* **RF-05.2 Contenuto d'acqua e dosaggio chimico:** calcolo dei litri d'acqua contenuti in una o più tratte di tubo (diametro interno e lunghezza) e stima delle quantità di glicole/antigelo o inibitori di corrosione in base alla percentuale desiderata.  
* **RF-05.3 Convertitore idraulico e tabelle diametri:**  
  * Potenza: kW ↔ kcal/h ↔ BTU/h.  
  * Pressione: bar ↔ mca ↔ mbar ↔ kPa ↔ Pa.  
  * Portata: l/s ↔ l/min ↔ l/h ↔ m³/h.  
  * Tabella di equivalenza rapida tra pollici (da 3/8" a 2"), DN e diametri esterni/interni reali per acciaio, rame, multistrato e PPR.

### **RF-06 — Funzioni Backend (PHP / MySQL) e Gestione Dati (Online \+ Sync)**

* **RF-06.1 Gestione utenti e profilo aziendale:** registrazione, login e salvataggio dei dati dell'installatore (ragione sociale, logo, P.IVA, contatti) da includere nei documenti esportati.  
* **RF-06.2 Gestione cantieri e storico calcoli:** associazione di ogni calcolo a un cantiere/cliente, salvataggio immediato in IndexedDB (offline) e sincronizzazione bidirezionale con il database MySQL appena torna la connessione, con gestione semplice dei conflitti (timestamp ultimo aggiornamento).  
* **RF-06.3 Cataloghi e tabelle normative centralizzate:** endpoint PHP che espone i dataset tecnici in formato JSON versionato (zone climatiche per comune/CAP, cataloghi tubi commerciali, rese radiatori standard, tabelle UC/DU). La PWA controlla la versione e aggiorna la cache locale solo in caso di modifiche.  
* **RF-06.4 Generazione Report PDF tecnici:** endpoint PHP (es. tramite libreria *Dompdf* o *mPDF*) che riceve i parametri e i risultati di un calcolo (es. verbale prova di tenuta UNI 11137 o scheda dimensionamento radiatori/vaso) e restituisce un PDF formattato con intestazione aziendale, pronto per il download o la condivisione su WhatsApp/email.

### **RF-07 — Integrazione AI con Google Gemini (Online)**

* **RF-07.1 Connessione sicura tramite API Key:** il backend PHP funge da intermediario (proxy) verso le REST API di Google Gemini. La API Key è configurata lato server (variabile d'ambiente o configurazione protetta fuori dalla webroot) e non viene mai esposta nel codice JavaScript del client. Opzionalmente può essere prevista una sezione amministrativa protetta per aggiornare la chiave o impostare una chiave personale cifrata a riposo sul database MySQL.  
* **RF-07.2 Assistente contestuale sui calcoli:** da qualsiasi modulo di calcolo l'utente può inviare i dati correnti all'assistente AI per chiedere verifiche di buon senso, spiegazioni sul risultato o raccomandazioni pratiche di posa (es. *"Per questa rete gas da 28 kW con perdita di 1.2 mbar, quale tratta mi conviene maggiorare per rientrare nei limiti?"*).  
* **RF-07.3 Supporto tecnico-normativo e diagnosi:** interfaccia chat dedicata per interrogare Gemini su dubbi operativi (es. codici errore caldaie, compatibilità materiali, promemoria su distanze e prescrizioni UNI 7129 / UNI 11137), utilizzando un *system prompt* verticale sul settore termoidraulico italiano.  
* **RF-07.4 Analisi multimodale da fotocamera (opzionale in Fase 3):** invio tramite PWA di una foto (es. targhetta tecnica di una caldaia o etichetta di un circolatore) al backend PHP che la inoltra a Gemini per estrarre automaticamente potenza, modelli o parametri da precompilare nei moduli di calcolo.  
* **RF-07.5 Gestione bozze offline e storico AI:** se l'utente è offline, può salvare la domanda in coda locale e inviarla al ripristino della connessione. Le risposte ricevute possono essere allegate alle note del cantiere su MySQL.

## **4\. Specifiche Tecniche e Modello Dati**

### **4.1 Schema Database MySQL (Entità Principali)**

| Tabella | Campi chiave | Scopo |
| :---- | :---- | :---- |
| users | id, email, password\_hash, company\_name, logo\_path, ai\_quota\_monthly, created\_at | Gestione autenticazione, intestazione report e limiti utilizzo AI. |
| projects | id, client\_uuid, user\_id, customer\_name, address, notes, updated\_at, deleted\_at | Anagrafica cantieri con UUID generato client-side per la sincronizzazione offline. |
| calculations | id, client\_uuid, project\_id, module\_type, title, input\_json, output\_json, updated\_at | Archiviazione flessibile dei calcoli eseguiti per cantiere in formato JSON. |
| catalog\_versions | catalog\_key, version, payload\_json, updated\_at | Distribuzione versionata di tabelle tecniche e normative verso la PWA. |
| ai\_requests\_log | id, user\_id, project\_id, prompt\_summary, model\_used, tokens\_in, tokens\_out, created\_at | Tracciamento consumi API Gemini, controllo costi e audit. |

### **4.2 Principali Endpoint API REST (Backend PHP)**

| Metodo e Percorso | Funzione | Note |
| :---- | :---- | :---- |
| POST /api/auth/login | Autenticazione utente | Rilascia token JWT o cookie di sessione HttpOnly/Secure. |
| GET /api/catalogs/manifest | Versioni cataloghi | Restituisce solo chiavi e numeri di versione per ridurre il traffico. |
| GET /api/catalogs/{key} | Download catalogo | Restituisce il JSON completo della tabella tecnica richiesta. |
| POST /api/sync | Sync cantieri e calcoli | Riceve modifiche locali offline e restituisce gli aggiornamenti server. |
| POST /api/reports/pdf | Generazione PDF | Riceve payload JSON del calcolo \+ template e restituisce application/pdf. |
| POST /api/ai/ask | Richiesta a Gemini | Valida input e quota utente, costruisce il prompt con contesto tecnico, chiama Gemini API via cURL e restituisce la risposta JSON/streaming. |

## **5\. Requisiti Non Funzionali (RNF)**

### **5.1 Usabilità e UX da Cantiere**

* **Installabilità PWA:** conformità completa ai criteri di installabilità (HTTPS, manifest.json con icone 192px/512px, Service Worker registrato).  
* **Inserimento dati semplificato:** uso sistematico di inputmode="decimal" sui campi numerici con conversione trasparente tra virgola e punto decimale.  
* **Aggiornamento live:** ricalcolo immediato durante la digitazione senza obbligare l'utente a premere un pulsante "Calcola".  
* **Ergonomia visiva e tattile:** pulsanti e campi input con altezza minima di 48 px, font ad alta leggibilità, palette ad alto contrasto con supporto tema chiaro (per luce esterna) e tema scuro (per locali tecnici).

### **5.2 Prestazioni**

* Avvio della PWA dalla schermata Home in modalità offline inferiore a 1.5 secondi su smartphone di fascia media.  
* Tempo di esecuzione di ogni formula locale inferiore a 50 ms.  
* Timeout configurabile sulle chiamate Gemini API (es. 20–30 secondi) con indicatore di caricamento e possibilità di annullamento.

### **5.3 Sicurezza e Controllo Costi AI**

* **Protezione API Key:** la chiave Gemini risiede esclusivamente sul backend PHP; accesso autenticato obbligatorio all'endpoint /api/ai/ask.  
* **Rate Limiting e Quote:** limite configurabile di richieste AI per utente (orario/mensile) registrato su MySQL per prevenire abusi o costi imprevisti.  
* **Sicurezza PHP/MySQL:** uso esclusivo di *prepared statements* PDO, validazione rigorosa degli input lato server, protezione CSRF/CORS e sanitizzazione dei dati inseriti nei PDF e nei prompt AI.  
* **Privacy:** avviso trasparente prima di inviare immagini o dati a Gemini, evitando l'invio di dati personali sensibili dei clienti (nome, indirizzo) nei prompt verso l'AI.

### **5.4 Vincoli Legali e Disclaimer**

* Ogni schermata di calcolo normativo (in particolare UNI 7129, UNI 9182, UNI 11137\) e ogni risposta generata da Gemini devono riportare un avviso sintetico che chiarisce la natura di **supporto operativo** dello strumento, ribadendo che non sostituisce la verifica strumentale né il progetto redatto da professionista abilitato nei casi previsti dalla normativa vigente (es. DM 37/08).

## **6\. Roadmap di Sviluppo Consigliata**

### **Fase 1 — MVP Offline \+ Infrastruttura Base**

* Struttura PWA (Manifest, Service Worker *Cache-First*, IndexedDB, layout mobile-first).  
* Moduli prioritari: Convertitore unità \+ tabella diametri, Pendenze scarichi e offset 45°, Fabbisogno termico \+ radiatori ($\Delta T$) \+ BTU, Portata acqua \+ diametri \+ vaso di espansione, Volume impianto e prova di tenuta gas (UNI 11137).  
* Setup database MySQL, autenticazione PHP base e primo endpoint /api/ai/ask testuale verso Gemini.

### **Fase 2 — Funzioni Normative Avanzate, Sync e Reportistica**

* Aggiunta moduli completi: Reti gas multi-tratta (Renouard), Unità di Carico (UNI 9182), Scarichi (UNI EN 12056\) e pluviali, Pavimento radiante, Bollitori ACS.  
* Sincronizzazione completa cantieri/calcoli tra IndexedDB e MySQL.  
* Sistema di cataloghi versionati e generatore PDF lato server PHP con personalizzazione aziendale.

### **Fase 3 — Evoluzione AI e Automazioni di Cantiere**

* Integrazione contestuale diretta ("Chiedi a Gemini su questo calcolo") in tutti i moduli.  
* Acquisizione multimodale via fotocamera (lettura targhette caldaie/componenti con estrazione dati strutturati JSON tramite Gemini).  
* Esportazione rapida di bozze di preventivo o note tecniche formattate per WhatsApp ed email.