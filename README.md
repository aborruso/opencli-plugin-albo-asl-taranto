# opencli asl-taranto

Plugin [opencli](https://github.com/jackwener/opencli) per l'Albo Pretorio dell'ASL di Taranto (<https://servizionline.asl.taranto.it/openweb/albo/albo_pretorio.php>).

Nessun login, nessun browser: solo HTTP GET. Lo storico usa l'export CSV annuale in formato aperto del sito.

## Installazione

```bash
opencli plugin install file:///home/aborruso/git/idee/albo-asl-taranto
```

(Il plugin è un symlink: le modifiche in questa directory sono subito attive.)

## Comandi

```bash
# Atti attualmente in pubblicazione (15 per pagina)
opencli asl-taranto list [--page N] [--limit 15]

# Dettaglio di un atto (id dalla colonna id di list/tipo)
opencli asl-taranto detail <id>

# Allegati di un atto, con URL di download (spesso .p7m)
opencli asl-taranto docs <id>

# Tipologie di atto con atti in pubblicazione
opencli asl-taranto tipi

# Atti in pubblicazione per tipologia (id da tipi)
opencli asl-taranto tipo <id> [--page N]

# Ricerca nello storico annuale (export CSV ufficiale, 2018+)
opencli asl-taranto search [--anno YYYY] [--oggetto X] [--tipo X] [--from yyyy-mm-dd] [--to yyyy-mm-dd] [--limit 50]

# Export annuale completo; per salvare su file:
opencli asl-taranto csv [--anno YYYY] [--tipoatto 17] [-f csv] > albo2026.csv
```

## Note

- Il sito sta dietro un WAF anti-bot che rifiuta i POST da client non-browser: la ricerca è quindi un filtro client-side sul CSV ufficiale, non una replica del form.
- La paginazione del sito richiede cookie di sessione + token CSRF: il plugin li ottiene in automatico con una prima GET.
- Output disponibili con `-f table|json|yaml|csv` (standard opencli).

## Struttura

- `shared.js` — helper: sessione/CSRF, parser HTML tabelle e dettaglio, parser CSV RFC4180
- `list.js` `detail.js` `docs.js` `tipi.js` `tipo.js` `search.js` `csv.js` — comandi
- `tasks/todo.md` — piano di lavoro con strategy note
- Memoria sito (endpoint verificati): `~/.opencli/sites/asl-taranto/`
