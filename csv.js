// Export completo dell'anno in formato aperto (righe del CSV ufficiale).
import { cli, Strategy } from '@jackwener/opencli/registry';
import { ArgumentError, EmptyResultError } from '@jackwener/opencli/errors';
import { fetchCsvText, csvRecords, requireYear } from './shared.js';

cli({
    site: 'asl-taranto',
    name: 'csv',
    access: 'read',
    description: 'Export annuale dell\'Albo in formato aperto (tutte le righe; per salvare: -f csv > albo.csv)',
    example: 'opencli asl-taranto csv --anno 2025 --limit 0',
    domain: 'servizionline.asl.taranto.it',
    strategy: Strategy.PUBLIC,
    browser: false,
    args: [
        { name: 'anno', type: 'int', default: new Date().getFullYear(), help: 'Anno (default: anno corrente; disponibile dal 2018)' },
        { name: 'tipoatto', type: 'string', default: '', help: 'Id numerico tipologia per il file dedicato (es. 17); vuoto = tutti' },
        { name: 'limit', type: 'int', default: 0, help: 'Massimo numero di righe; 0 = tutte' },
    ],
    columns: ['tipo', 'numeroAtto', 'dataAtto', 'oggetto', 'inizioPubblicazione', 'finePubblicazione', 'ufficio', 'importoPresunto'],
    func: async (args) => {
        const anno = requireYear(args.anno ?? new Date().getFullYear());
        const limit = Number(args.limit ?? 0);
        if (!Number.isInteger(limit) || limit < 0) throw new ArgumentError('limit deve essere un intero >= 0 (0 = tutte le righe)');
        const tipoatto = String(args.tipoatto ?? '').trim();
        if (tipoatto && !/^\d+$/.test(tipoatto)) {
            throw new ArgumentError(`tipoatto deve essere un id numerico (es. 17) o vuoto, ricevuto: "${tipoatto}"`);
        }

        const records = csvRecords(await fetchCsvText(anno, tipoatto));
        if (records.length === 0) {
            throw new EmptyResultError(`asl-taranto csv anno ${anno}`, 'Export CSV vuoto per questi parametri');
        }
        const rows = (limit > 0 ? records.slice(0, limit) : records).map((rec) => ({
            tipo: rec['Tipo'],
            numeroAtto: rec['numero atto'],
            dataAtto: rec['Data atto'],
            oggetto: rec['Oggetto'],
            inizioPubblicazione: rec['Inizio pubblicazione'],
            finePubblicazione: rec['Fine pubblicazione'],
            ufficio: rec['Ufficio'],
            importoPresunto: rec['Importo presunto'],
        }));
        return rows;
    },
});
