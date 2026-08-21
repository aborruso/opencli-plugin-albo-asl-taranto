# LOG

## 2026-08-21

- Aggiunto comando `storico` (browser: true): ricerca sullo storico completo (tutti gli anni) usando il form del sito nel browser reale via opencli. Il form è GET con CSRF iniettato da JS; fetch same-origin dal browser (credentials:'include') passa il WAF. Verificato su marzo 2024 (es. id 28313).
- Scoperta/smentita: per gli **atti scaduti** il sito NON espone i documenti (albo_dettagli_full.php non ha label "Documenti" né link doc.php) — i PDF/.p7m sono serviti solo finché l'atto è in pubblicazione. Limite del sito, non del plugin.
- Rifiutata l'evasione del WAF (spoofing TLS, replay challenge Radware): non è nostro, e la skill opencli-adapter-author lo vieta. La via legittima (browser reale) copre lo stesso bisogno.
- Memorizzato in project memory: usare **jq** per parsing JSON, mai python inline.

## 2026-08-21

- Ricognizione sito albo: SSR PHP, nessuna API; WAF Radware blocca i POST non-browser (400) → adapter GET-only, strategia `PUBLIC` / `browser:false`.
- Scoperto export CSV annuale ufficiale (`csv.php?anno&tipoatto`, 2018+, 9 colonne) → usato per `search` e `csv`.
- Creato plugin opencli `asl-taranto` (7 comandi: list, detail, docs, tipi, tipo, search, csv), installato via `file://` (symlink).
- Verificati tutti i comandi con output reale e casi limite (id inesistente, pagina fuori range, anno senza export, filtri senza risultati) → typed errors con exit code corretti.
- Paginazione: cookie sessione + CSRF ottenuti con GET della pagina 1; i link di `tipo` preservano la tipologia.
- Parser CSV RFC4180 interno (niente dipendenze di terze parti, richiesto dalla skill opencli-adapter-author); gestisce virgolette, virgole e `\r\n` nei campi.
- Memoria sito scritta in `~/.opencli/sites/asl-taranto/` (endpoints.json, notes.md).
