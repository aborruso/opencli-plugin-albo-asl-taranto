# LOG

## 2026-08-21

- Ricognizione sito albo: SSR PHP, nessuna API; WAF Radware blocca i POST non-browser (400) → adapter GET-only, strategia `PUBLIC` / `browser:false`.
- Scoperto export CSV annuale ufficiale (`csv.php?anno&tipoatto`, 2018+, 9 colonne) → usato per `search` e `csv`.
- Creato plugin opencli `asl-taranto` (7 comandi: list, detail, docs, tipi, tipo, search, csv), installato via `file://` (symlink).
- Verificati tutti i comandi con output reale e casi limite (id inesistente, pagina fuori range, anno senza export, filtri senza risultati) → typed errors con exit code corretti.
- Paginazione: cookie sessione + CSRF ottenuti con GET della pagina 1; i link di `tipo` preservano la tipologia.
- Parser CSV RFC4180 interno (niente dipendenze di terze parti, richiesto dalla skill opencli-adapter-author); gestisce virgolette, virgole e `\r\n` nei campi.
- Memoria sito scritta in `~/.opencli/sites/asl-taranto/` (endpoints.json, notes.md).
