# opencli plugin `asl-taranto` — Albo Pretorio ASL di Taranto

Plugin opencli per https://servizionline.asl.taranto.it/openweb/albo/albo_pretorio.php

## Strategy note (opencli-adapter-author skill)

- Strategy: `PUBLIC`, `browser: false` — fetch HTTP lato Node, nessun login, nessun browser.
- Contract: stable — sito PA pubblico: tabelle HTML + export CSV ufficiale.
- Evidence:
  - GET `albo_pretorio.php` → tabella `#tabella_albo`, 15 righe/pagina; paginazione GET con cookie sessione + CSRF (entrambi da una prima GET).
  - GET `albo_dettagli.php?id=N` → blocchi label/strong + allegati (`doc.php`, `.p7m`).
  - GET `albo_pretorio_tipologia.php?tipologia=N` → filtro tipologia (9 righe per tip=17).
  - GET `csv.php?anno=YYYY&tipoatto=T` → 302 → `/openweb/data/csv/albo[T]<anno>.csv` (4359 record anno 2026 (aggiornato almeno giornalmente)).
  - WAF Radware (`__uzm*`, `SSJSConnectorObj`): POST del form ricerca → 400 per client non-browser. La ricerca usa quindi l'export CSV ufficiale con filtro client-side.
- CSV: quoting RFC4180 (virgole dentro Oggetto) → mini-parser dedicato, nessuna dipendenza di terze parti.

## Comandi

| Comando | Fonte | Note |
|---|---|---|
| `info` | `albo_pretorio.php` + tipologie | quantità da leggere prima di iterare |
| `list` | `albo_pretorio.php` | atti in pubblicazione, `--page`, `--limit` |
| `detail <id>` | `albo_dettagli.php?id=` | campi atto + nomi allegati |
| `docs <id>` | `albo_dettagli.php?id=` | una riga per allegato, con URL |
| `tipi` | `albo_pretorio_tipologia.php` | tipologie con conteggi |
| `tipo <id>` | `albo_pretorio_tipologia.php?tipologia=` | atti in pubblicazione per tipologia |
| `search` | `csv.php?anno=` | storico annuale filtrato (oggetto/tipo/date), 2018→ |
| `csv` | `csv.php?anno=[&tipoatto=]` | export righe CSV annue |

## Fasi

- [x] Ricognizione endpoint + skill opencli-adapter-author
- [x] Scaffold plugin (`opencli-plugin.json`, `package.json`, `shared.js`)
- [x] Comandi: list, detail, docs, tipi, tipo, search, csv
- [x] Installa plugin: `opencli plugin install file://$PWD`
- [x] Verifica: ogni comando con output reale; casi limite (pagina fuori range, id inesistente, anno senza dati, filtro senza risultati)
- [x] LOG.md + README.md

## Domande aperte

- La paginazione di `tipo` preserva `tipologia` nei link? Verificato in fase test (sì: i link contengono `tipologia`).
- Il file CSV per-tipologia ha la stessa intestazione? Verificato in fase test (sì: `Tipo,numero atto,...`).

## Fase — comando `info` (richiesta utente, vocale 2026-08-23)

Motivazione: chi automatizza deve conoscere le quantità *prima* di ciclare. Oggi il numero
di pagine si scopre solo sbagliando (`--page 9999` → "disponibili 1-12"): il dato è già
calcolato da `paginationLinks()` ma esposto solo dentro un `EmptyResultError`.

- [x] `info.js`: comando senza argomenti, `Strategy.PUBLIC`, `browser: false`
      → verify: `opencli asl-taranto info` restituisce una riga
- [x] Campi: `pagine` (max da `paginationLinks`), `attiPerPagina` (righe pagina 1),
      `attiInPubblicazione` (somma conteggi da `albo_pretorio_tipologia.php`),
      `ultimoProgressivo` (primo record della pagina 1)
      → verify: `pagine` == 12 e `attiInPubblicazione` coerente con `tipi`
- [x] `maxPage()` estratto in `shared.js`, riusato da `fetchListPage` (nessuna logica duplicata)
      → verify: `list --page 9999` continua a dare "disponibili 1-N"
- [x] README: riga comando + nota "usalo prima di ciclare"
      → verify: `opencli asl-taranto info` nell'elenco comandi

### Non fare (deciso)
- Niente totale annuo dentro `info`: richiederebbe scaricare il CSV. Resta `csv`/`search`.

### Verificato sul campo (2026-08-23)
- Nessuna discrepanza 4359/4690: `wc -l` contava righe fisiche, il campo `oggetto` ha
  a capo dentro le virgolette. Record reali 2026 = 4359 = `numeroProgressivo` più recente.
  Il conteggio in `c95cc11` era corretto.
- `docs <id>` elenca già tutti gli allegati in una chiamata: non serve alcun conteggio a monte.
- Difetti della sorgente (non del plugin, da non "correggere"): 30 record senza `numeroAtto`;
  45 righe con `tipo|numeroAtto` ripetuto, di cui alcune identiche su tutti i campi.

### Review (2026-08-23)
- `info` → `pagine: 12, attiPerPagina: 15, attiInPubblicazione: 179, progressivoPiuRecente: 2026/0004359`.
- Somma tipologie verificata contro la finestra implicata dalla paginazione (11 pagine piene + ultima
  parziale → 166-180): 179 ci sta, nessuna riga aggregata che raddoppi il conteggio.
- `progressivoPiuRecente` è l'atto più recente *in pubblicazione*, non il totale annuo: coincidono oggi
  ma non è un invariante (quando l'ultimo atto esce dalla pubblicazione smettono). Totale annuo → `csv`.
- Costo: 2 GET (lista pagina 1 + tipologie). Scelta consapevole per avere il totale esatto invece di
  una stima `pagine × 15`.
- Nessuna regressione: `list --page 9999` continua a rispondere "disponibili 1-12".
