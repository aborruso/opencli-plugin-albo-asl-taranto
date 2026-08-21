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
