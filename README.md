# opencli asl-taranto

Plugin [opencli](https://github.com/jackwener/opencli) per l'Albo Pretorio dell'ASL di Taranto (<https://servizionline.asl.taranto.it/openweb/albo/albo_pretorio.php>).

Nessun login, nessun browser: solo HTTP GET. Lo storico usa l'export CSV annuale in formato aperto del sito.

## Installazione (passo per passo)

Serve **opencli** (il runner). Se non lo hai mai installato:

**1. Installa Node.js >= 20** (se manca): <https://nodejs.org/>

**2. Installa opencli** (da terminale):

```bash
npm install -g @jackwener/opencli
```

Verifica che sia partito:

```bash
opencli --version          # deve stampare una versione (es. 1.8.6)
opencli doctor             # "Everything looks good"
```

> Se usi macOS o Windows, in alternativa c'è l'app desktop OpenCLIApp che installa e gestisce il comando `opencli` da sola: <https://opencli.info/download>.

**3. Installa il plugin** (da qualsiasi directory):

```bash
opencli plugin install github:aborruso/opencli-plugin-albo-asl-taranto
```

**4. Prova subito** (dati reali dell'albo, nessun login):

```bash
opencli asl-taranto list --limit 5
```

Vedi la sezione Comandi qui sotto per il resto.

> **`storico` (ricerca su più anni) richiede anche il browser reale**: estensione opencli su Chrome (<https://chromewebstore.google.com/detail/opencli/ildkmabpimmkaediidaifkhjpohdnifk>) e `opencli doctor` che risponde "Everything looks good". Serve perché il WAF del sito rifiuta i client non-browser su quella ricerca. Gli altri 8 comandi funzionano senza browser.

**Aggiornare il plugin**:

```bash
opencli plugin update --all
```

Aggiorna tutti i plugin installati. Per aggiornare solo questo:

```bash
opencli plugin update asl-taranto
```

L'aggiornamento riscarica il repo e prende sempre l'ultimo commit pubblicato: non serve
attendere un cambio di numero di versione. Per verificare che sia andato a buon fine,
controlla che i comandi elencati includano quelli nuovi:

```bash
opencli plugin list
opencli asl-taranto info      # presente dal 23/08/2026
```

Se `info` risponde "unknown command", l'aggiornamento non è stato applicato: reinstalla con
`opencli plugin install github:aborruso/opencli-plugin-albo-asl-taranto`.

**Sviluppare in locale** (invece del passo 3):

```bash
cd ~/git/idee/albo-asl-taranto
opencli plugin install file://$(pwd)
```

## Comandi

```bash
# Quantità dell'Albo: da leggere prima di iterare (pagine, atti per pagina, totale)
opencli asl-taranto info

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
