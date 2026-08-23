/**
 * Shared helpers for the asl-taranto plugin (Albo Pretorio ASL di Taranto).
 *
 * Tutto funziona via GET: il WAF del sito (Radware) rifiuta con 400 i POST
 * provenienti da client non-browser, quindi la ricerca storica è costruita
 * sull'export CSV ufficiale (csv.php) con filtro client-side.
 */
import { ArgumentError, CommandExecutionError, EmptyResultError } from '@jackwener/opencli/errors';

export const HOST = 'servizionline.asl.taranto.it';
export const BASE = `https://${HOST}/openweb/albo`;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// ---------------------------------------------------------------- http

function mergeCookies(prev, setCookies) {
    const jar = new Map();
    String(prev || '')
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((pair) => {
            const i = pair.indexOf('=');
            jar.set(pair.slice(0, i), pair.slice(i + 1));
        });
    for (const line of setCookies || []) {
        const head = line.split(';')[0];
        const i = head.indexOf('=');
        jar.set(head.slice(0, i), head.slice(i + 1));
    }
    return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}

/** GET di una pagina HTML, con cattura/riuso dei cookie di sessione. */
export async function fetchHtml(url, { cookie } = {}) {
    let resp;
    try {
        resp = await fetch(url, {
            headers: {
                'User-Agent': UA,
                Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
                ...(cookie ? { Cookie: cookie } : {}),
            },
            redirect: 'follow',
        });
    } catch (error) {
        throw new CommandExecutionError(`asl-taranto request failed: ${error?.message || error}`);
    }
    if (!resp.ok) throw new CommandExecutionError(`asl-taranto request failed: HTTP ${resp.status} for ${url}`);
    const html = await resp.text();
    return { html, cookie: mergeCookies(cookie, resp.headers.getSetCookie()) };
}

/** GET dell'export CSV annuale (segue il 302 verso /openweb/data/csv/). */
export async function fetchCsvText(anno, tipoatto = '') {
    const url = `${BASE}/csv.php?anno=${encodeURIComponent(anno)}&tipoatto=${encodeURIComponent(tipoatto || '')}`;
    let resp;
    try {
        resp = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
    } catch (error) {
        throw new CommandExecutionError(`asl-taranto csv request failed: ${error?.message || error}`);
    }
    if (!resp.ok) throw new CommandExecutionError(`asl-taranto csv request failed: HTTP ${resp.status}`);
    const text = await resp.text();
    if (!/^Tipo,/.test(text)) {
        throw new EmptyResultError(
            `asl-taranto csv anno ${anno}${tipoatto ? ` tipoatto ${tipoatto}` : ''}`,
            'Nessun export CSV per questi parametri (anni disponibili: 2018+)',
        );
    }
    return text;
}

// ---------------------------------------------------------------- html

const NAMED_ENTITIES = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
    hellip: '\u2026', mdash: '\u2014', ndash: '\u2013', rsquo: '\u2019',
    lsquo: '\u2018', ldquo: '\u201c', rdquo: '\u201d', laquo: '\u00ab',
    raquo: '\u00bb', deg: '\u00b0', euro: '\u20ac',
};

export function decodeEntities(value) {
    return String(value)
        .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
        .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
        .replace(/&([a-z]+);/gi, (m, name) => NAMED_ENTITIES[name.toLowerCase()] ?? m);
}

export function stripTags(value) {
    return decodeEntities(String(value).replace(/<[^>]+>/g, ''));
}

export function cleanText(value) {
    return decodeEntities(String(value).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

/**
 * Righe della tabella dell'albo (#tabella_albo). Ritorna oggetti con chiavi
 * dedicate (non-collidenti con le columns dei comandi):
 * { pubId, numero, oggettoRaw, attoRaw, affissioneRaw, scadenzaRaw }
 */
export function parseAlboRows(html) {
    const out = [];
    const trRe = /<tr[^>]*class="[^"]*paginated_element[^"]*"[^>]*>([\s\S]*?)<\/tr>/g;
    const tdRe = /<td[^>]*>([\s\S]*?)<\/td>/g;
    let trMatch;
    while ((trMatch = trRe.exec(html)) !== null) {
        const cells = [];
        let tdMatch;
        tdRe.lastIndex = 0;
        while ((tdMatch = tdRe.exec(trMatch[1])) !== null) cells.push(tdMatch[1]);
        if (cells.length < 5) continue;
        const linkRe = /albo_dettagli\.php\?id=(\d+)[^'"]*['"][^>]*>([^<]*)</;
        const link = linkRe.exec(cells[0]);
        if (!link) continue;
        out.push({
            pubId: link[1],
            numero: cleanText(link[2]),
            oggettoRaw: cleanText(cells[1]),
            attoRaw: cleanText(cells[2]),
            affissioneRaw: cleanText(cells[3]),
            scadenzaRaw: cleanText(cells[4]),
        });
    }
    return out;
}

/** Link di paginazione {page → path} estratti dal dropdown/lista pagine. */
export function paginationLinks(html) {
    const links = new Map();
    const re = /href=(['"])([^'"]*tabella_albo\[page\]=(\d+)[^'"]*)\1/g;
    let m;
    while ((m = re.exec(html)) !== null) {
        const page = Number(m[3]);
        if (!links.has(page)) links.set(page, m[2].replace(/&amp;/g, '&'));
    }
    return links;
}

/** Numero dell'ultima pagina della lista (1 se non c'è paginazione). */
export function maxPage(html) {
    const pages = paginationLinks(html);
    return pages.size === 0 ? 1 : Math.max(1, ...pages.keys());
}

/**
 * Pagina N della lista (15 righe/pagina). La paginazione GET richiede i cookie
 * di sessione e il CSRF della stessa sessione: si carica la pagina 1 (che li
 * fornisce entrambi) e poi si chiede la pagina desiderata con il suo URL esatto.
 */
export async function fetchListPage(page, tipologiaId = null) {
    const listPath = tipologiaId
        ? `albo_pretorio_tipologia.php?tipologia=${encodeURIComponent(tipologiaId)}`
        : 'albo_pretorio.php';
    const first = await fetchHtml(`${BASE}/${listPath}`);
    if (page <= 1) return first.html;
    const target = paginationLinks(first.html).get(page);
    if (!target) {
        throw new EmptyResultError(
            `asl-taranto pagina ${page}`,
            `Pagina fuori intervallo (disponibili 1-${maxPage(first.html)})`,
        );
    }
    const url = target.startsWith('http') ? target : `https://${HOST}${target}`;
    const second = await fetchHtml(url, { cookie: first.cookie });
    return second.html;
}

/**
 * Pagina di dettaglio di un atto. Ritorna { fields: Map label→valore grezzo,
 * h3s: [...], html } — chiavi dedicate, non-collidenti con le columns.
 */
export async function fetchDetailParts(id) {
    const { html } = await fetchHtml(`${BASE}/albo_dettagli.php?id=${encodeURIComponent(id)}`);
    const fields = new Map();
    const labelRe = /<label[^>]*class="[^"]*visually-hidden[^"]*"[^>]*>\s*([^<]+?)\s*<\/label>([\s\S]*?)<strong[^>]*>([\s\S]*?)<\/strong>/g;
    let m;
    while ((m = labelRe.exec(html)) !== null) {
        if (!fields.has(m[1].trim())) fields.set(m[1].trim(), m[3]);
    }
    const h3s = [];
    const h3Re = /<h3[^>]*>([\s\S]*?)<\/h3>/g;
    while ((m = h3Re.exec(html)) !== null) h3s.push(cleanText(m[1]));
    return { fields, h3s, html };
}

/** Allegati di un atto: [{ nome, formato, url }] (esclude i link "&info"). */
export function parseAttachments(html) {
    const out = [];
    const re = /<a([^>]*)>([^<]*)<\/a>/g;
    let m;
    while ((m = re.exec(html)) !== null) {
        const attrs = m[1];
        const href = /href=(['"])([^'"]+)\1/.exec(attrs)?.[2] || '';
        if (!href.includes('doc.php') || /[?&]info$/.test(href)) continue;
        const formato = (/type=(['"])([^'"]*)\1/.exec(attrs)?.[2] || '').trim();
        const nome = cleanText(m[2]);
        out.push({ nome, formato, url: href.startsWith('http') ? href : `https://${HOST}${href.replace(/&amp;/g, '&')}` });
    }
    return out;
}

// ---------------------------------------------------------------- csv

/** Parser CSV RFC4180 (campi quoted, virgole/a-capo interni). */
export function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (inQuotes) {
            if (c === '"') {
                if (text[i + 1] === '"') { field += '"'; i++; } else { inQuotes = false; }
            } else {
                field += c;
            }
        } else if (c === '"') {
            inQuotes = true;
        } else if (c === ',') {
            row.push(field); field = '';
        } else if (c === '\n') {
            row.push(field); field = '';
            if (row.some((v) => v.trim() !== '')) rows.push(row);
            row = [];
        } else if (c !== '\r') {
            field += c;
        }
    }
    row.push(field);
    if (row.some((v) => v.trim() !== '')) rows.push(row);
    return rows;
}

export const CSV_HEADERS = [
    'Tipo', 'numero atto', 'Data atto', 'Oggetto',
    'Inizio pubblicazione', 'Fine pubblicazione', 'Ente', 'Ufficio', 'Importo presunto',
];

/** Righe del CSV annuale come oggetti indicizzati sull'intestazione. */
export function csvRecords(text) {
    const rows = parseCsv(text);
    if (rows.length < 2) return [];
    return rows.slice(1).map((r) => {
        const rec = {};
        CSV_HEADERS.forEach((h, i) => { rec[h] = decodeEntities((r[i] ?? '').trim()); });
        return rec;
    });
}

// ---------------------------------------------------------------- date

/** Accetta yyyy-mm-dd o dd/mm/yyyy, ritorna yyyy-mm-dd ('' se vuoto). */
export function normalizeDateArg(value, label) {
    const v = String(value ?? '').trim();
    if (!v) return '';
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (m) return v;
    m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    throw new ArgumentError(`${label} deve essere in formato yyyy-mm-dd o dd/mm/yyyy (ricevuto: "${v}")`);
}

/** dd/mm/yyyy (dal CSV) → yyyy-mm-dd, '' se non valida. */
export function itDateToIso(value) {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(String(value ?? '').trim());
    return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

/** Anno intero a 4 cifre. */
export function requireYear(value, label = 'anno') {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1000 || n > 9999) {
        throw new ArgumentError(`${label} deve essere un anno a 4 cifre (ricevuto: "${value}")`);
    }
    return n;
}
