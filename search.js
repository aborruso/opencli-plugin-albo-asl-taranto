// Ricerca nello storico dell'Albo via export CSV annuale (filtro client-side:
// il sito blocca con 400 i POST del form da client non-browser).
import { cli, Strategy } from '@jackwener/opencli/registry';
import { ArgumentError, EmptyResultError } from '@jackwener/opencli/errors';
import { fetchCsvText, csvRecords, normalizeDateArg, itDateToIso, requireYear } from './shared.js';

cli({
    site: 'asl-taranto',
    name: 'search',
    access: 'read',
    description: 'Ricerca nello storico annuale dell\'Albo (export CSV ufficiale, 2018+)',
    example: 'opencli asl-taranto search --anno 2026 --oggetto concorso',
    domain: 'servizionline.asl.taranto.it',
    strategy: Strategy.PUBLIC,
    browser: false,
    args: [
        { name: 'anno', type: 'int', default: new Date().getFullYear(), help: 'Anno (default: anno corrente)' },
        { name: 'oggetto', type: 'string', default: '', help: 'Filtro testo sull\'oggetto (sottostringa, case-insensitive)' },
        { name: 'tipo', type: 'string', default: '', help: 'Filtro sulla tipologia di atto (sottostringa, es. DETERMINAZIONI)' },
        { name: 'from', type: 'string', default: '', help: 'Inizio pubblicazione da yyyy-mm-dd (o dd/mm/yyyy)' },
        { name: 'to', type: 'string', default: '', help: 'Inizio pubblicazione fino a yyyy-mm-dd (o dd/mm/yyyy)' },
        { name: 'limit', type: 'int', default: 50, help: 'Massimo numero di righe (max 1000)' },
    ],
    columns: ['tipo', 'numeroAtto', 'dataAtto', 'oggetto', 'inizioPubblicazione', 'finePubblicazione', 'ufficio', 'importoPresunto'],
    func: async (args) => {
        const anno = requireYear(args.anno ?? new Date().getFullYear());
        const limit = Number(args.limit ?? 50);
        if (!Number.isInteger(limit) || limit < 1) throw new ArgumentError('limit deve essere un intero >= 1');
        if (limit > 1000) throw new ArgumentError('limit deve essere <= 1000');
        const oggettoFilter = String(args.oggetto ?? '').trim().toLowerCase();
        const tipoFilter = String(args.tipo ?? '').trim().toLowerCase();
        const fromIso = normalizeDateArg(args.from, 'from');
        const toIso = normalizeDateArg(args.to, 'to');

        const records = csvRecords(await fetchCsvText(anno));
        const filtered = records.filter((rec) => {
            if (oggettoFilter && !rec['Oggetto'].toLowerCase().includes(oggettoFilter)) return false;
            if (tipoFilter && !rec['Tipo'].toLowerCase().includes(tipoFilter)) return false;
            const inizio = itDateToIso(rec['Inizio pubblicazione']);
            if (fromIso && (!inizio || inizio < fromIso)) return false;
            if (toIso && (!inizio || inizio > toIso)) return false;
            return true;
        });

        if (filtered.length === 0) {
            const filtri = [oggettoFilter && `oggetto="${oggettoFilter}"`, tipoFilter && `tipo="${tipoFilter}"`,
                fromIso && `da ${fromIso}`, toIso && `a ${toIso}`].filter(Boolean).join(', ') || 'nessun filtro';
            throw new EmptyResultError(`asl-taranto search anno ${anno}`, `Nessun risultato (${filtri})`);
        }

        return filtered.slice(0, limit).map((rec) => ({
            tipo: rec['Tipo'],
            numeroAtto: rec['numero atto'],
            dataAtto: rec['Data atto'],
            oggetto: rec['Oggetto'],
            inizioPubblicazione: rec['Inizio pubblicazione'],
            finePubblicazione: rec['Fine pubblicazione'],
            ufficio: rec['Ufficio'],
            importoPresunto: rec['Importo presunto'],
        }));
    },
});
