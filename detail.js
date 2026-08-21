// Dettaglio di un atto dell'Albo Pretorio (campi + nomi allegati).
import { cli, Strategy } from '@jackwener/opencli/registry';
import { ArgumentError, EmptyResultError } from '@jackwener/opencli/errors';
import { fetchDetailParts, cleanText } from './shared.js';

cli({
    site: 'asl-taranto',
    name: 'detail',
    access: 'read',
    description: 'Dettaglio di un atto per id (vedi colonna id di list/tipo)',
    example: 'opencli asl-taranto detail 43991',
    domain: 'servizionline.asl.taranto.it',
    strategy: Strategy.PUBLIC,
    browser: false,
    args: [
        { name: 'id', type: 'int', required: true, positional: true, help: 'Id pubblicazione (es. 43991)' },
    ],
    columns: ['numeroProgressivo', 'oggetto', 'atto', 'dataAffissione', 'dataScadenza', 'giorniPubblicazione', 'ufficio', 'allegati'],
    func: async (args) => {
        const id = Number(args.id);
        if (!Number.isInteger(id) || id <= 0) throw new ArgumentError(`id non valido: "${args.id}" (atteso intero, es. 43991)`);

        const { fields, h3s, html } = await fetchDetailParts(id);
        const numero = cleanText(fields.get('Pubblicazione nr.') ?? '');
        if (!numero) {
            throw new EmptyResultError(`asl-taranto dettaglio id ${id}`, 'Atto inesistente o non più in pubblicazione');
        }

        const scadenzaRaw = cleanText(fields.get('Data scadenza') ?? '');
        const scadenzaDate = (/^\d{2}\/\d{2}\/\d{4}/.exec(scadenzaRaw) || [''])[0];
        const giorni = Number((/\((\d+)\)/.exec(scadenzaRaw) || [])[1] ?? 0);

        const attoRaw = cleanText(fields.get('Atto') ?? '');
        const ufficio = cleanText(fields.get('Ufficio') ?? '');
        const allegatiBlock = fields.get('Documenti') ?? '';
        const allegati = (allegatiBlock.match(/<a[^>]*>/g) || [])
            .filter((a) => !/&info['"]/.test(a))
            .length;

        const oggetto = h3s.find((t) => t && !/javascript/i.test(t)) ?? '';

        return [{
            numeroProgressivo: numero,
            oggetto,
            atto: attoRaw,
            dataAffissione: cleanText(fields.get('Data affissione') ?? ''),
            dataScadenza: scadenzaDate,
            giorniPubblicazione: giorni,
            ufficio,
            allegati,
        }];
    },
});
