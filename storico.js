// Ricerca nello storico dell'Albo (TUTTI gli anni) usando il browser reale.
//
// Il form di ricerca dello storico (albo_pretorio_full.php) è GET con CSRF
// iniettato da JavaScript: il token non è estraibile da un client HTTP puro,
// e i POST sono rifiutati dal WAF (Radware). Questo comando fa girare la
// ricerca dentro il tuo Chrome via opencli browser: stessa origine, stesso
// CSRF, stessi cookie — è il browser del sito, quindi il WAF la lascia
// passare. Niente evasione: usa il percorso previsto.
import { cli, Strategy } from '@jackwener/opencli/registry';
import { ArgumentError, CommandExecutionError, EmptyResultError } from '@jackwener/opencli/errors';

cli({
    site: 'asl-taranto',
    name: 'storico',
    access: 'read',
    description: 'Ricerca nello storico completo (più anni) via form del sito, browser reale',
    example: 'opencli asl-taranto storico --oggetto incarico --from 2024-03-01 --to 2024-03-31',
    domain: 'servizionline.asl.taranto.it',
    strategy: Strategy.COOKIE,
    browser: true,
    args: [
        { name: 'oggetto', type: 'string', default: '', help: 'Testo nell\'oggetto' },
        { name: 'tipo', type: 'int', default: 0, help: 'Id tipologia (0 = tutte, es. 17 = concorsi)' },
        { name: 'nr-atto', type: 'string', default: '', help: 'Numero atto (es. 2126)' },
        { name: 'from', type: 'string', default: '', help: 'Data atto da yyyy-mm-dd' },
        { name: 'to', type: 'string', default: '', help: 'Data atto a yyyy-mm-dd' },
        { name: 'page', type: 'int', default: 1, help: 'Pagina risultati' },
    ],
    columns: ['id', 'numeroAtto', 'dataAtto', 'tipo', 'oggetto', 'url'],
    func: async (page, args) => {
        const oggetto = String(args.oggetto ?? '').trim();
        const nrAtto = String(args['nr-atto'] ?? '').trim();
        const tipo = Number(args.tipo ?? 0);
        const from = String(args.from ?? '').trim();
        const to = String(args.to ?? '').trim();
        const pageNum = Number(args.page ?? 1);
        if (!Number.isInteger(pageNum) || pageNum < 1) throw new ArgumentError('page deve essere un intero >= 1');
        if (!oggetto && !nrAtto && !tipo && !from && !to) {
            throw new ArgumentError('serve almeno un parametro di ricerca (oggetto, tipo, nr-atto, from, to)');
        }

        await page.goto('https://servizionline.asl.taranto.it/openweb/albo/albo_pretorio_full.php');

        const result = await page.evaluate(`(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      // il CSRF è iniettato da JS: aspetta che compaia
      for (let i = 0; i < 30; i++) {
        if (document.querySelector('form input[name=CSRF]')) break;
        await sleep(200);
      }
      const form = document.querySelector('#search_albo_form');
      if (!form || !document.querySelector('form input[name=CSRF]')) {
        return { kind: 'nopage', detail: 'form di ricerca non trovato (JS non eseguito?)' };
      }
      const fd = new FormData(form);
      fd.set('search_albo[OGGETTO]', ${JSON.stringify(oggetto)});
      fd.set('search_albo[NRATTO]', ${JSON.stringify(nrAtto)});
      fd.set('search_albo[TIPOATTO]', ${JSON.stringify(tipo ? String(tipo) : '')});
      fd.set('search_albo[DATA_ATTO_1]', ${JSON.stringify(from)});
      fd.set('search_albo[DATA_ATTO_2]', ${JSON.stringify(to)});
      fd.set('tabella_albo[page]', String(${pageNum}));
      fd.set('tabella_albo[start]', String((${pageNum} - 1) * 15));
      const params = new URLSearchParams(fd);
      const csrfToken = document.querySelector('form input[name=CSRF]')?.value || '';
      const res = await fetch('/openweb/albo/albo_pretorio_full.php?' + params.toString(), { credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      if (res.status === 400) return { kind: 'waf', detail: 'HTTP 400 (WAF): il browser non ha superato il controllo anti-bot in questa sessione' };
      if (!res.ok) return { kind: 'http', httpStatus: res.status };
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const rows = [];
      for (const tr of doc.querySelectorAll('tr')) {
        const a = tr.querySelector('a[href*="albo_dettagli_full"]');
        if (!a) continue;
        const href = a.getAttribute('href') || '';
        const m = href.match(/id=(\\d+)/);
        if (!m) continue;
        const cells = [...tr.querySelectorAll('td')].map((td) => td.textContent.trim());
        rows.push({ id: Number(m[1]), data: cells, url: href.includes('http') ? href : location.origin + href, csrf: csrfToken });
      }
      return { kind: 'ok', rows };
    })()`);

        if (result?.kind === 'nopage' || result?.kind === 'waf' || result?.kind === 'http') {
            throw new CommandExecutionError(`storico fallito: ${result.detail || 'HTTP ' + result.httpStatus}`);
        }
        if (result?.kind !== 'ok') {
            throw new CommandExecutionError(`storico: risposta inattesa ${JSON.stringify(result)}`);
        }
        if (result.rows.length === 0) {
            throw new EmptyResultError('asl-taranto storico', 'Nessun risultato per i parametri di ricerca');
        }
        return result.rows.map((r) => ({
            id: r.id,
            // data: [Vai, Oggetto, Tipo, Numero atto, Data atto]
            numeroAtto: r.data[3] ?? '',
            dataAtto: r.data[4] ?? '',
            tipo: r.data[2] ?? '',
            oggetto: r.data[1] ?? '',
            url: (r.url || '').replace('&amp;', '&'),
            csrf: String(r.csrf || ''),
        }));
    },
});