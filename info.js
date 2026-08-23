// Quantità dell'Albo prima di iterare: pagine, atti per pagina, atti in pubblicazione.
// Serve a chi automatizza: senza questo il numero di pagine si scopre solo
// sbagliando (una richiesta fuori intervallo). Due GET, entrambe già usate
// altrove: la pagina 1 della lista e l'elenco delle tipologie.
import { cli, Strategy } from '@jackwener/opencli/registry';
import { EmptyResultError } from '@jackwener/opencli/errors';
import { BASE, fetchHtml, fetchListPage, parseAlboRows, maxPage, cleanText } from './shared.js';

cli({
    site: 'asl-taranto',
    name: 'info',
    access: 'read',
    description: 'Quantità dell\'Albo (pagine, atti per pagina, atti in pubblicazione) da leggere prima di iterare',
    example: 'opencli asl-taranto info',
    domain: 'servizionline.asl.taranto.it',
    strategy: Strategy.PUBLIC,
    browser: false,
    args: [],
    columns: ['pagine', 'attiPerPagina', 'attiInPubblicazione', 'progressivoPiuRecente'],
    func: async () => {
        const html = await fetchListPage(1);
        const rows = parseAlboRows(html);
        if (rows.length === 0) {
            throw new EmptyResultError('asl-taranto info', 'Nessun atto in pubblicazione');
        }

        const { html: tipiHtml } = await fetchHtml(`${BASE}/albo_pretorio_tipologia.php`);
        const re = /albo_pretorio_tipologia\.php\?tipologia=(\d+)(['"][^>]*)>([\s\S]*?)<\/a>/g;
        let totale = 0;
        let m;
        while ((m = re.exec(tipiHtml)) !== null) {
            totale += Number((/\((\d+)\)\s*$/.exec(cleanText(m[3])) || [])[1] ?? 0);
        }

        return [{
            pagine: maxPage(html),
            attiPerPagina: rows.length,
            attiInPubblicazione: totale,
            progressivoPiuRecente: rows[0].numero,
        }];
    },
});
