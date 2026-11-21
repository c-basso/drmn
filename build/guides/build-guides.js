const fs = require('fs');
const path = require('path');

const { renderTemplate, stripHtml } = require('../template-engine');
const { SITE_URL, APP_STORE_URL, APP_ID, DEFAULT_OG_LOGO, GUIDE_REDIRECTS, getAnalyticsContext } = require('../constants');

const ROOT_DIR = path.join(__dirname, '..', '..');
const PAGES_DIR = path.join(__dirname, 'pages');
const TEMPLATE_PATH = path.join(__dirname, 'template-guide.html');
const HUB_TEMPLATE_PATH = path.join(__dirname, 'template-guides-index.html');
const GUIDES_OUT_DIR = path.join(ROOT_DIR, 'guides');

const APP_FULL_NAME = 'Sound Machine Deep Sleep DRMN';

const LABELS = {
    logo_alt: 'DRMN sleep sounds app icon',
    guides: 'Guides',
    faq: 'FAQ',
    download: 'Download',
    last_updated: 'Last updated',
    app_full_name: APP_FULL_NAME,
    app_icon_alt: `${APP_FULL_NAME} app icon`,
    download_aria: `Download ${APP_FULL_NAME} on the App Store`,
    badge_alt: 'Download on the App Store',
    faq_heading: 'Frequently asked questions',
    related_heading: 'Related guides',
    privacy: 'Privacy',
    terms: 'Terms',
    blog: 'Blog'
};

function readJsonFile(filePath) {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function absoluteHubUrl() {
    return `${SITE_URL.replace(/\/?$/, '/')}guides/`;
}

function absoluteGuideUrl(slug) {
    return `${SITE_URL.replace(/\/?$/, '/')}guides/${slug}/`;
}

function formatDisplayDate(isoDate) {
    return new Intl.DateTimeFormat('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC'
    }).format(new Date(`${isoDate}T12:00:00Z`));
}

function validateGuide(guide, fileName) {
    const required = [
        'slug', 'title', 'meta_title', 'description', 'kicker', 'lede',
        'datePublished', 'dateModified', 'answer_html', 'body_html',
        'faq_html', 'faq', 'cta_tagline', 'card_title', 'card_description', 'short_title'
    ];
    for (const field of required) {
        if (guide[field] === undefined || guide[field] === '') {
            throw new Error(`Guide ${fileName} is missing required field "${field}"`);
        }
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(guide.slug)) {
        throw new Error(`Guide ${fileName} has invalid slug "${guide.slug}"`);
    }
}

function loadGuides() {
    if (!fs.existsSync(PAGES_DIR)) {
        return [];
    }

    const guides = fs.readdirSync(PAGES_DIR)
        .filter((name) => name.endsWith('.json'))
        .map((fileName) => {
            const guide = readJsonFile(path.join(PAGES_DIR, fileName));
            validateGuide(guide, fileName);
            return guide;
        })
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.slug.localeCompare(b.slug));

    const slugs = new Set();
    for (const guide of guides) {
        if (slugs.has(guide.slug)) {
            throw new Error(`Duplicate guide slug "${guide.slug}"`);
        }
        slugs.add(guide.slug);
    }

    return guides;
}

function buildArticleSchema(guide, canonical) {
    return {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: guide.title,
        description: guide.description,
        datePublished: guide.datePublished,
        dateModified: guide.dateModified,
        author: { '@type': 'Organization', name: 'DRMN' },
        publisher: { '@type': 'Organization', name: 'DRMN', url: SITE_URL, logo: { '@type': 'ImageObject', url: DEFAULT_OG_LOGO } },
        mainEntityOfPage: canonical,
        image: `${SITE_URL.replace(/\/?$/, '/')}img/icon-1024.png`
    };
}

function buildFaqSchema(guide) {
    return {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: guide.faq.map((item) => ({
            '@type': 'Question',
            name: stripHtml(item.question),
            acceptedAnswer: { '@type': 'Answer', text: stripHtml(item.answer) }
        }))
    };
}

function buildBreadcrumbSchema(guide, canonical) {
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
            { '@type': 'ListItem', position: 2, name: 'Guides', item: absoluteHubUrl() },
            { '@type': 'ListItem', position: 3, name: guide.title, item: canonical }
        ]
    };
}

function prepareGuideContext(guide, buildTimestamp) {
    const canonical = absoluteGuideUrl(guide.slug);

    return {
        meta: {
            version: buildTimestamp,
            title: guide.meta_title,
            description: guide.description,
            og_title: guide.title,
            og_description: guide.description,
            og_image: `${SITE_URL.replace(/\/?$/, '/')}img/icon-1024.png`,
            canonical,
            app_store_id: APP_ID
        },
        guide: {
            ...guide,
            dateModifiedDisplay: formatDisplayDate(guide.dateModified),
            related: (guide.related || []).map((item) => ({
                title: item.title,
                url: `/guides/${item.slug}/`
            }))
        },
        labels: LABELS,
        cta: { url: APP_STORE_URL },
        footer: { copyright: `© ${new Date(buildTimestamp).getFullYear()} c-basso` },
        seo: {
            structured_data: {
                article: buildArticleSchema(guide, canonical),
                faqpage: buildFaqSchema(guide),
                breadcrumb_list: buildBreadcrumbSchema(guide, canonical)
            }
        },
        analytics: getAnalyticsContext()
    };
}

const HUB = {
    meta_title: 'Sleep Sound Guides: White Noise, Rain, Fan & Deep Sleep Sounds | DRMN',
    og_title: 'Sleep Sound Guides — How to Use Sound to Sleep Better',
    description: 'Practical guides on white noise apps, sound machines, rain and fan sounds, deep sleep sounds, baby white noise, snoring, and sleep timers — with exact steps in DRMN.',
    kicker: 'Guides',
    title: 'Sleep sound guides',
    intro: 'Each guide answers one sleep question first — which sound to play, how loud, for how long — then shows the exact steps to do it in Sound Machine Deep Sleep DRMN on iPhone.',
    read_label: 'Read the guide →',
    cta_tagline: 'Free white noise, rain, fan and deep sleep sounds with a fade-out timer.'
};

function buildHubSchemas(guides) {
    const hubUrl = absoluteHubUrl();
    return {
        collection_page: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: HUB.og_title,
            description: HUB.description,
            url: hubUrl,
            inLanguage: 'en',
            isPartOf: { '@type': 'WebSite', name: 'DRMN', url: SITE_URL },
            mainEntity: {
                '@type': 'ItemList',
                numberOfItems: guides.length,
                itemListElement: guides.map((guide, index) => ({
                    '@type': 'ListItem',
                    position: index + 1,
                    url: absoluteGuideUrl(guide.slug),
                    name: guide.title
                }))
            }
        },
        breadcrumb_list: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
                { '@type': 'ListItem', position: 2, name: 'Guides', item: hubUrl }
            ]
        }
    };
}

function buildGuidesHub(guides, buildTimestamp) {
    const template = fs.readFileSync(HUB_TEMPLATE_PATH, 'utf8');
    const context = {
        meta: {
            version: buildTimestamp,
            title: HUB.meta_title,
            description: HUB.description,
            og_title: HUB.og_title,
            og_image: `${SITE_URL.replace(/\/?$/, '/')}img/icon-1024.png`,
            canonical: absoluteHubUrl(),
            app_store_id: APP_ID
        },
        hub: {
            ...HUB,
            items: guides.map((guide) => ({
                title: guide.card_title,
                description: guide.card_description,
                url: `/guides/${guide.slug}/`
            }))
        },
        labels: LABELS,
        cta: { url: APP_STORE_URL },
        footer: { copyright: `© ${new Date(buildTimestamp).getFullYear()} c-basso` },
        seo: { structured_data: buildHubSchemas(guides) },
        analytics: getAnalyticsContext()
    };
    const html = renderTemplate(template, context, 'guides');
    fs.mkdirSync(GUIDES_OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(GUIDES_OUT_DIR, 'index.html'), html, 'utf8');
    console.log('✅ Successfully built guides/index.html');
}

/**
 * GitHub Pages cannot send 301s, so merged guides get a noindex page with canonical + instant refresh.
 */
function writeGuideRedirects(guides) {
    const live = new Set(guides.map((g) => g.slug));
    const blogPostsDir = path.join(__dirname, '..', 'blog', 'posts');
    for (const [slug, targetPath] of Object.entries(GUIDE_REDIRECTS || {})) {
        if (live.has(slug)) {
            throw new Error(`GUIDE_REDIRECTS has "${slug}" but build/guides/pages/${slug}.json still exists`);
        }
        const m = targetPath.match(/^\/(blog|guides)\/([a-z0-9-]+)\/$/);
        const targetExists = m && (m[1] === 'guides'
            ? live.has(m[2])
            : fs.existsSync(path.join(blogPostsDir, `${m[2]}.json`)));
        if (!targetExists) {
            throw new Error(`GUIDE_REDIRECTS target ${targetPath} for "${slug}" is not a live post or guide`);
        }
        const target = `${SITE_URL.replace(/\/$/, '')}${targetPath}`;
        const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, follow">
  <title>Redirecting…</title>
  <link rel="canonical" href="${target}">
  <meta http-equiv="refresh" content="0; url=${targetPath}">
  <script>location.replace('${targetPath}');</script>
</head>
<body>
  <p><a href="${targetPath}">Continue</a></p>
</body>
</html>
`;
        const dir = path.join(GUIDES_OUT_DIR, slug);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
        console.log(`↪️  guides/${slug}/ → ${targetPath}`);
    }
}

function buildGuides({ buildTimestamp }) {
    const guides = loadGuides();
    if (guides.length === 0) {
        console.log('ℹ️  No guides found — skipping guides build');
        return [];
    }

    const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');

    for (const guide of guides) {
        const outputDir = path.join(GUIDES_OUT_DIR, guide.slug);
        fs.mkdirSync(outputDir, { recursive: true });
        const context = prepareGuideContext(guide, buildTimestamp);
        const html = renderTemplate(template, context, 'guides');
        fs.writeFileSync(path.join(outputDir, 'index.html'), html, 'utf8');
        console.log(`✅ Successfully built guides/${guide.slug}/index.html`);
    }

    buildGuidesHub(guides, buildTimestamp);
    writeGuideRedirects(guides);

    console.log(`📁 Guides: ${guides.length} page(s) + hub`);
    return collectGuideUrls(guides);
}

function collectGuideUrls(guides = loadGuides()) {
    return [absoluteHubUrl(), ...guides.map((guide) => absoluteGuideUrl(guide.slug))];
}

function collectGuideSitemapEntries() {
    const entries = loadGuides().map((guide) => ({
        loc: absoluteGuideUrl(guide.slug),
        lastmod: String(guide.dateModified || guide.datePublished).slice(0, 10)
    }));
    const hubLastmod = entries.map((entry) => entry.lastmod).sort().pop();
    return [{ loc: absoluteHubUrl(), lastmod: hubLastmod }, ...entries];
}

/** Landing-page guide cards (same content for every locale; guides are English). */
function getGuideCards() {
    const guides = loadGuides();
    return {
        hub_url: '/guides/',
        hub_label: 'All sleep sound guides →',
        items: guides.map((guide) => ({
            title: guide.card_title,
            description: guide.card_description,
            url: `/guides/${guide.slug}/`
        })),
        footer_items: guides
            .filter((guide) => guide.in_footer)
            .map((guide) => ({
                short_title: guide.short_title,
                url: `/guides/${guide.slug}/`
            }))
    };
}

module.exports = {
    buildGuides,
    loadGuides,
    collectGuideUrls,
    collectGuideSitemapEntries,
    getGuideCards
};
