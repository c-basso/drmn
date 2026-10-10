/**
 * Google Search Console export → gsc/ (git-ignored).
 *
 * Usage: node build/gsc-report.js [days=90] [--skip-inspect | --inspect-only]
 * Auth: service_account.json (the service account must be a user of the Search Console property,
 *       and the Search Console API must be enabled in its GCP project).
 * Output (CSV + JSON, overwritten on each run):
 *   gsc/queries.csv         query, clicks, impressions, ctr, position
 *   gsc/pages.csv           page, clicks, impressions, ctr, position
 *   gsc/query-page.csv      query, page, … (which page ranks for which query)
 *   gsc/countries.csv       country, …
 *   gsc/index-status.csv    URL Inspection for every <loc> in sitemaps/*.xml:
 *                           verdict, coverage state, last crawl, canonicals, impressions
 *   gsc/sitemaps.csv        Search Console sitemap status: last read, pending, errors, submitted vs indexed
 *   gsc/meta.json           property, date range, row counts, index-status summary
 *
 * URL Inspection quota: 2,000 calls/day and 600/min per property.
 */
const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'gsc');
const KEY_PATH = path.join(ROOT, 'service_account.json');
const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const PROPERTY_CANDIDATES = ['sc-domain:drmn.xyz', 'https://drmn.xyz/'];
const ROW_LIMIT = 25000;
const SITEMAPS_DIR = path.join(ROOT, 'sitemaps');
const INSPECT_CONCURRENCY = 4;
const INSPECT_FIELDS = [
    'url', 'verdict', 'coverageState', 'indexingState', 'robotsTxtState', 'pageFetchState',
    'lastCrawlTime', 'crawledAs', 'googleCanonical', 'userCanonical', 'canonicalMismatch',
    'inSitemap', 'impressions_90d', 'clicks_90d', 'error',
];

function isoDate(d) {
    return d.toISOString().slice(0, 10);
}

function toCsv(header, rows) {
    const esc = (v) => {
        const s = v == null ? '' : String(v);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [header.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n') + '\n';
}

async function pickProperty(sc) {
    const { data } = await sc.sites.list();
    const available = (data.siteEntry || []).map((s) => s.siteUrl);
    const found = PROPERTY_CANDIDATES.find((p) => available.includes(p));
    if (!found) {
        throw new Error(
            `Service account has no access to ${PROPERTY_CANDIDATES.join(' / ')}. Visible properties: ${available.join(', ') || 'none'}`
        );
    }
    return found;
}

async function query(sc, siteUrl, startDate, endDate, dimensions) {
    const rows = [];
    for (let startRow = 0; ; startRow += ROW_LIMIT) {
        const { data } = await sc.searchanalytics.query({
            siteUrl,
            requestBody: { startDate, endDate, dimensions, rowLimit: ROW_LIMIT, startRow, dataState: 'all' },
        });
        const batch = data.rows || [];
        rows.push(...batch);
        if (batch.length < ROW_LIMIT) break;
    }
    return rows.map((r) => [
        ...r.keys,
        r.clicks,
        r.impressions,
        Math.round(r.ctr * 10000) / 100,
        Math.round(r.position * 10) / 10,
    ]);
}

function sitemapUrls() {
    if (!fs.existsSync(SITEMAPS_DIR)) throw new Error(`Missing ${SITEMAPS_DIR} — run npm run sitemap first`);
    const urls = new Set();
    for (const file of fs.readdirSync(SITEMAPS_DIR).filter((f) => f.endsWith('.xml')).sort()) {
        const xml = fs.readFileSync(path.join(SITEMAPS_DIR, file), 'utf8');
        for (const [, loc] of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
            if (!/\.xml$/i.test(loc)) urls.add(loc);
        }
    }
    return [...urls];
}

async function inspectOne(sc, siteUrl, url) {
    for (let attempt = 1; ; attempt++) {
        try {
            const { data } = await sc.urlInspection.index.inspect({
                requestBody: { inspectionUrl: url, siteUrl, languageCode: 'en-US' },
            });
            const r = data.inspectionResult?.indexStatusResult || {};
            return {
                verdict: r.verdict || '',
                coverageState: r.coverageState || '',
                indexingState: r.indexingState || '',
                robotsTxtState: r.robotsTxtState || '',
                pageFetchState: r.pageFetchState || '',
                lastCrawlTime: r.lastCrawlTime || '',
                crawledAs: r.crawledAs || '',
                googleCanonical: r.googleCanonical || '',
                userCanonical: r.userCanonical || '',
                canonicalMismatch: r.googleCanonical && r.userCanonical && r.googleCanonical !== r.userCanonical ? 'yes' : '',
                inSitemap: (r.sitemap || []).length ? 'yes' : 'no',
                error: '',
            };
        } catch (err) {
            const status = err.code || err.response?.status;
            if ((status === 429 || status >= 500) && attempt < 4) {
                await new Promise((res) => setTimeout(res, 2000 * attempt));
                continue;
            }
            return { error: `${status || ''} ${err.message || err}`.trim() };
        }
    }
}

async function inspectAll(sc, siteUrl, pageStats) {
    const urls = sitemapUrls();
    console.log(`🔎 URL Inspection: ${urls.length} sitemap URLs`);
    const results = new Array(urls.length);
    let next = 0;
    let done = 0;
    async function worker() {
        while (next < urls.length) {
            const i = next++;
            results[i] = { url: urls[i], ...(await inspectOne(sc, siteUrl, urls[i])) };
            done++;
            if (done % 10 === 0 || done === urls.length) process.stdout.write(`  … ${done}/${urls.length}\r`);
        }
    }
    await Promise.all(Array.from({ length: INSPECT_CONCURRENCY }, worker));
    process.stdout.write('\n');

    for (const r of results) {
        const stats = pageStats.get(r.url) || { impressions: 0, clicks: 0 };
        r.impressions_90d = stats.impressions;
        r.clicks_90d = stats.clicks;
    }
    // Not indexed first, then by section/URL.
    const rank = (r) => (r.error ? 0 : r.verdict === 'PASS' ? 2 : 1);
    results.sort((a, b) => rank(a) - rank(b) || a.coverageState.localeCompare(b.coverageState) || a.url.localeCompare(b.url));
    fs.writeFileSync(
        path.join(OUT_DIR, 'index-status.csv'),
        toCsv(INSPECT_FIELDS, results.map((r) => INSPECT_FIELDS.map((f) => r[f] ?? '')))
    );

    const summary = {};
    for (const r of results) {
        const key = r.error ? `ERROR: ${r.error.slice(0, 80)}` : r.coverageState || r.verdict || 'unknown';
        summary[key] = (summary[key] || 0) + 1;
    }
    console.log(`  ✅ gsc/index-status.csv  ${results.length} URLs`);
    for (const [state, n] of Object.entries(summary).sort((a, b) => b[1] - a[1])) console.log(`     ${String(n).padStart(3)}  ${state}`);
    return summary;
}

async function reportSitemaps(sc, siteUrl) {
    const { data } = await sc.sitemaps.list({ siteUrl });
    const rows = (data.sitemap || []).map((s) => {
        const web = (s.contents || []).find((c) => c.type === 'web') || {};
        return [
            s.path, s.isSitemapsIndex ? 'index' : (s.type || ''), s.lastSubmitted || '', s.lastDownloaded || '',
            s.isPending ? 'yes' : 'no', s.errors ?? 0, s.warnings ?? 0, web.submitted ?? '', web.indexed ?? '',
        ];
    });
    fs.writeFileSync(
        path.join(OUT_DIR, 'sitemaps.csv'),
        toCsv(['path', 'type', 'lastSubmitted', 'lastDownloaded', 'pending', 'errors', 'warnings', 'submitted', 'indexed'], rows)
    );
    console.log(`🗺️  gsc/sitemaps.csv  ${rows.length} sitemap(s)`);
    for (const [p, type, , downloaded, pending, errors, warnings, submitted] of rows) {
        const read = downloaded ? `last read ${downloaded.slice(0, 10)}` : 'never read';
        const flags = [pending === 'yes' ? 'pending' : '', Number(errors) ? `${errors} error(s)` : '', Number(warnings) ? `${warnings} warning(s)` : '']
            .filter(Boolean).join(', ');
        console.log(`     ${p}  [${type}] ${read}${submitted !== '' ? `, ${submitted} URLs` : ''}${flags ? `  ⚠️ ${flags}` : ''}`);
    }
    return rows.map(([p, type, lastSubmitted, lastDownloaded, pending, errors, warnings]) => ({ path: p, type, lastSubmitted, lastDownloaded, pending, errors, warnings }));
}

async function main() {
    const args = process.argv.slice(2);
    const days = Number(args.find((a) => /^\d+$/.test(a))) || 90;
    const skipInspect = args.includes('--skip-inspect');
    const inspectOnly = args.includes('--inspect-only');
    if (!fs.existsSync(KEY_PATH)) throw new Error(`Missing ${KEY_PATH}`);
    const key = require(KEY_PATH);
    const auth = new google.auth.JWT({ email: key.client_email, key: key.private_key, scopes: [SCOPE] });
    await auth.authorize();
    const sc = google.searchconsole({ version: 'v1', auth });

    const siteUrl = await pickProperty(sc);
    const end = new Date();
    end.setDate(end.getDate() - 2); // GSC data lags ~2 days
    const start = new Date(end);
    start.setDate(start.getDate() - days + 1);
    const [startDate, endDate] = [isoDate(start), isoDate(end)];
    console.log(`📊 ${siteUrl}  ${startDate} → ${endDate}`);

    fs.mkdirSync(OUT_DIR, { recursive: true });
    const metrics = ['clicks', 'impressions', 'ctr_%', 'position'];
    const reports = {
        queries: ['query'],
        pages: ['page'],
        'query-page': ['query', 'page'],
        countries: ['country'],
    };
    const counts = {};
    const pageStats = new Map();
    for (const [name, dims] of Object.entries(inspectOnly ? { pages: ['page'] } : reports)) {
        const rows = await query(sc, siteUrl, startDate, endDate, dims);
        rows.sort((a, b) => b[dims.length + 1] - a[dims.length + 1]); // by impressions
        if (name === 'pages') for (const r of rows) pageStats.set(r[0], { clicks: r[1], impressions: r[2] });
        if (inspectOnly) continue;
        fs.writeFileSync(path.join(OUT_DIR, `${name}.csv`), toCsv([...dims, ...metrics], rows));
        counts[name] = rows.length;
        console.log(`  ✅ gsc/${name}.csv  ${rows.length} rows`);
    }
    const sitemaps = await reportSitemaps(sc, siteUrl);
    const indexStatus = skipInspect ? undefined : await inspectAll(sc, siteUrl, pageStats);
    const metaPath = path.join(OUT_DIR, 'meta.json');
    const previous = inspectOnly && fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
    fs.writeFileSync(
        metaPath,
        JSON.stringify(
            {
                ...previous,
                siteUrl,
                ...(inspectOnly ? {} : { startDate, endDate, counts }),
                generatedAt: new Date().toISOString(),
                sitemaps,
                ...(indexStatus ? { indexStatus, inspectedAt: new Date().toISOString() } : {}),
            },
            null,
            2
        ) + '\n'
    );
}

main().catch((err) => {
    console.error('❌', err.message || err);
    process.exit(1);
});
