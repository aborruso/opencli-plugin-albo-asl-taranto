// Allegati di un atto dell'Albo Pretorio, con URL di download (doc.php).
import { cli, Strategy } from '@jackwener/opencli/registry';
import { ArgumentError, EmptyResultError } from '@jackwener/opencli/errors';
import { fetchDetailParts, parseAttachments } from './shared.js';

cli({
    site: 'asl-taranto',
    name: 'docs',
    access: 'read',
    description: 'Allegati di un atto per id, con URL di download (spesso .p7m)',
    example: 'opencli asl-taranto docs 43991',
    domain: 'servizionline.asl.taranto.it',
    strategy: Strategy.PUBLIC,
    browser: false,
    args: [
        { name: 'id', type: 'int', required: true, positional: true, help: 'Id pubblicazione (es. 43991)' },
    ],
    columns: ['id', 'allegato', 'formato', 'url'],
    func: async (args) => {
        const id = Number(args.id);
        if (!Number.isInteger(id) || id <= 0) throw new ArgumentError(`id non valido: "${args.id}" (atteso intero, es. 43991)`);

        const { fields, html } = await fetchDetailParts(id);
        if (!fields.get('Pubblicazione nr.')) {
            throw new EmptyResultError(`asl-taranto dettaglio id ${id}`, 'Atto inesistente o non più in pubblicazione');
        }
        const atts = parseAttachments(html);
        if (atts.length === 0) {
            throw new EmptyResultError(`asl-taranto allegati id ${id}`, 'Atto senza allegati scaricabili');
        }
        return atts.map((a) => ({
            id,
            allegato: a.nome,
            formato: a.formato,
            url: a.url,
        }));
    },
});
