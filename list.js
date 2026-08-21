// Atti attualmente in pubblicazione nell'Albo Pretorio dell'ASL di Taranto.
import { cli, Strategy } from '@jackwener/opencli/registry';
import { ArgumentError, EmptyResultError } from '@jackwener/opencli/errors';
import { fetchListPage, parseAlboRows } from './shared.js';

cli({
    site: 'asl-taranto',
    name: 'list',
    access: 'read',
    description: 'Atti in pubblicazione nell\'Albo Pretorio (15 per pagina)',
    example: 'opencli asl-taranto list --page 2',
    domain: 'servizionline.asl.taranto.it',
    strategy: Strategy.PUBLIC,
    browser: false,
    args: [
        { name: 'page', type: 'int', default: 1, help: 'Numero di pagina (15 atti per pagina)' },
        { name: 'limit', type: 'int', default: 15, help: 'Massimo numero di righe (max 15)' },
    ],
    columns: ['numeroProgressivo', 'id', 'oggetto', 'atto', 'dataAffissione', 'finePubblicazione'],
    func: async (args) => {
        const page = Number(args.page ?? 1);
        if (!Number.isInteger(page) || page < 1) throw new ArgumentError('page deve essere un intero >= 1');
        const limit = Number(args.limit ?? 15);
        if (!Number.isInteger(limit) || limit < 1) throw new ArgumentError('limit deve essere un intero >= 1');
        if (limit > 15) throw new ArgumentError('limit deve essere <= 15 (una pagina per richiesta)');

        const html = await fetchListPage(page);
        const parsed = parseAlboRows(html);
        if (parsed.length === 0) {
            throw new EmptyResultError(`asl-taranto list pagina ${page}`, 'Nessun atto in pubblicazione su questa pagina');
        }
        return parsed.slice(0, limit).map((r) => ({
            numeroProgressivo: r.numero,
            id: Number(r.pubId),
            oggetto: r.oggettoRaw,
            atto: r.attoRaw,
            dataAffissione: r.affissioneRaw,
            finePubblicazione: r.scadenzaRaw,
        }));
    },
});
