// Tipologie di atto con numero di atti attualmente in pubblicazione.
import { cli, Strategy } from '@jackwener/opencli/registry';
import { EmptyResultError } from '@jackwener/opencli/errors';
import { BASE, fetchHtml, cleanText } from './shared.js';

cli({
    site: 'asl-taranto',
    name: 'tipi',
    access: 'read',
    description: 'Tipologie di atto e atti attualmente in pubblicazione per ciascuna',
    example: 'opencli asl-taranto tipi',
    domain: 'servizionline.asl.taranto.it',
    strategy: Strategy.PUBLIC,
    browser: false,
    args: [],
    columns: ['id', 'tipologia', 'attiInPubblicazione'],
    func: async () => {
        const { html } = await fetchHtml(`${BASE}/albo_pretorio_tipologia.php`);
        const out = [];
        const re = /albo_pretorio_tipologia\.php\?tipologia=(\d+)(['"][^>]*)>([\s\S]*?)<\/a>/g;
        let m;
        while ((m = re.exec(html)) !== null) {
            const label = cleanText(m[3]);
            const count = Number((/\((\d+)\)\s*$/.exec(label) || [])[1] ?? 0);
            out.push({
                id: Number(m[1]),
                tipologia: label.replace(/\s*\(\d+\)\s*$/, '').trim(),
                attiInPubblicazione: count,
            });
        }
        if (out.length === 0) throw new EmptyResultError('asl-taranto tipi', 'Nessuna tipologia trovata');
        return out;
    },
});
