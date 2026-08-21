# opencli asl-taranto

Plugin [opencli](https://github.com/jackwener/opencli) per l'Albo Pretorio dell'ASL di Taranto (<https://servizionline.asl.taranto.it/openweb/albo/albo_pretorio.php>).

Nessun login, nessun browser: solo HTTP GET. Lo storico usa l'export CSV annuale in formato aperto del sito.

## Prerequisiti

- Node.js >= 20 e opencli >= 1.8.6: `npm install -g @jackwener/opencli`
- Per i **7 comandi GET** (`list`, `detail`, `docs`, `tipi`, `tipo`, `search`, `csv`): nessun browser, nessun login.
- Per **`storico`** (ricerca su più anni): serve il browser reale — estensione opencli su Chrome (https://chromewebstore.google.com/detail/opencli/ildkmabpimmkaediidaifkhjpohdnifk) e `opencli doctor` ok. Il WAF del sito rifiuta i client non-browser su quella ricerca.

## Installazione

Da GitHub (consigliata, aggiornamenti con `opencli plugin update --all`):

```bash
opencli plugin install github:aborruso/opencli-plugin-albo-asl-taranto
```

In locale (sviluppo):

```bash
cd ~/git/idee/albo-asl-taranto
opencli plugin install file://$(pwd)
```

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

# Ricerca nello storico completo (più anni) via form del sito — richiede il browser
# reale (le richieste HTTP pure sono filtrate dal WAF): usa il tuo Chrome con l'estensione opencli.
opencli asl-taranto storico --oggetto incarico --from 2024-03-01 --to 2024-03-31

# Export annuale completo; per salvare su file:
opencli asl-taranto csv [--anno YYYY] [--tipoatto 17] [-f csv] > albo2026.csv
```

## Note

- Il sito sta dietro un WAF anti-bot che rifiuta i POST da client non-browser: la ricerca è quindi un filtro client-side sul CSV ufficiale, non una replica del form.
- La paginazione del sito richiede cookie di sessione + token CSRF: il plugin li ottiene in automatico con una prima GET.
- Gli **allegati (PDF/.p7m) sono serviti solo finché l'atto è in pubblicazione**: per gli atti scaduti il sito non li espone (né su `albo_dettagli_full.php`). Da qui il limite: `docs` funziona solo sugli atti correnti.
- `storico` richiede il browser reale (extension opencli collegata): il CSRF del form dello storico è iniettato via JS e il WAF rifiuta i client non-browser su quella ricerca.
- Output disponibili con `-f table|json|yaml|csv` (standard opencli).

## Struttura

- `shared.js` — helper: sessione/CSRF, parser HTML tabelle e dettaglio, parser CSV RFC4180
- `list.js` `detail.js` `docs.js` `tipi.js` `tipo.js` `search.js` `csv.js` — comandi GET-only
- `storico.js` — ricerca storica multiplo via browser reale (browser: true, CSRF da JS)
- `tasks/todo.md` — piano di lavoro con strategy note
- Memoria sito (endpoint verificati): `~/.opencli/sites/asl-taranto/`
