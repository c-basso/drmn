const fs = require('fs');
const path = require('path');

// After domain verification, paste codes from Search Console / Bing Webmaster Tools.
// ChatGPT Search uses Bing — submit sitemap at https://www.bing.com/webmasters
const GOOGLE_SITE_VERIFICATION = ''; // verified by DNS TXT record
const MS_VALIDATE = 'E15B500A4986A32DDDF23064D5A94A0F';

const SITE_URL = 'https://drmn.xyz/';
const DEFAULT_LANGUAGE = 'en';

const APP_ID = '6746480683';
const APP_STORE_URL = `https://apps.apple.com/app/id${APP_ID}`;
const AUTHOR_URL = 'https://apps.apple.com/developer/id1239180595';

const FOOTER_PRIVACY_URL = '/privacy.html';
const FOOTER_TERMS_URL = '/terms.html';
const FOOTER_BLOG_URL = '/blog/';

const BLOG_POSTS_PER_PAGE = 10;

const DEFAULT_OG_LOGO = `${SITE_URL}img/logo.webp`;

// Shipped locales are active; add a line after adding build/<code>.json.
const LANGUAGES = [
    DEFAULT_LANGUAGE,
    'ru',
    'es',
    'fr',
    'de',
    'it',
    'pt',
    'ja',
    'ko',
    'zh',
    'cs',
    'da',
    'el',
    'fi',   // Suomi
    'fil',  // Filipino (hreflang: tl)
    'he',   // עברית (RTL)
    'hr',   // Hrvatski
    'hu',   // Magyar
    'id',   // Bahasa Indonesia
    'ms',   // Bahasa Melayu
    'nl',   // Nederlands
    'no',   // Norsk (hreflang: nb)
    'pl',   // Polski
    'ro',   // Română
    'sk',   // Slovenčina
    'sv',   // Svenska
    'bg',   // Български
    'sl',   // Slovenščina
    'ca',   // Català
    'hi',   // हिन्दी
    'bn',   // বাংলা
    'ml',   // മലയാളം
    'th',   // ไทย
    'tr',   // Türkçe
    'uk',   // Українська
    'vi'    // Tiếng Việt
];

/** URL path code -> hreflang when they differ (e.g. /fil/ -> tl, /pt/ -> pt-BR). */
const HREFLANG_BY_CODE = {
    fil: 'tl',
    no: 'nb',
    pt: 'pt-BR',
    zh: 'zh-CN'
};

/** Home page per language. `code` is the path and the name of build/<code>.json. */
const URLS = LANGUAGES.map((code) => ({
    code,
    hreflang: HREFLANG_BY_CODE[code] || code,
    url: code === DEFAULT_LANGUAGE ? SITE_URL : `${SITE_URL}${code}/`
}));

/** Added to `meta` of every page (templates: {{meta.app_store_id}}, {{meta.ms_validate}}). */
const SHARED_SITE_META = {
    app_store_id: APP_ID,
    ...(GOOGLE_SITE_VERIFICATION ? { google_site_verification: GOOGLE_SITE_VERIFICATION } : {}),
    ...(MS_VALIDATE ? { ms_validate: MS_VALIDATE } : {})
};

/** JSON-LD shared by every language; build/<code>.json adds or overrides fields (the image caption). */
const STRUCTURED_DATA = {
    software_application: {
        image: { '@type': 'ImageObject', url: DEFAULT_OG_LOGO, width: 176, height: 176 }
    }
};

/* Guides: English only, one file per guide in build/guides/<slug>.json, built to /guides/<slug>/. */
const ROOT_DIR = path.join(__dirname, '..');
const GUIDES_DIR = path.join(__dirname, 'guides');
const GUIDES_HUB_URL = `${SITE_URL}guides/`;
const GUIDE_LANGUAGES = [DEFAULT_LANGUAGE];

function getGuideSlugs(lang = DEFAULT_LANGUAGE) {
    if (lang !== DEFAULT_LANGUAGE || !fs.existsSync(GUIDES_DIR)) {
        return [];
    }
    return fs.readdirSync(GUIDES_DIR)
        .filter((name) => name.endsWith('.json'))
        .map((name) => name.slice(0, -'.json'.length))
        .sort();
}

const guideHubUrl = () => GUIDES_HUB_URL;
const guideUrlForSlug = (slug) => `${GUIDES_HUB_URL}${slug}/`;
const guideOutputPathFor = (slug) => path.join(ROOT_DIR, 'guides', slug, 'index.html');
const guideHubOutputPath = () => path.join(ROOT_DIR, 'guides', 'index.html');
const getGuideAlternates = (slug) => [{ lang: DEFAULT_LANGUAGE, hreflang: DEFAULT_LANGUAGE, url: guideUrlForSlug(slug) }];
const getGuideHubAlternates = () => [{ lang: DEFAULT_LANGUAGE, hreflang: DEFAULT_LANGUAGE, url: GUIDES_HUB_URL }];

const GUIDE_URLS = getGuideSlugs().map((slug) => ({
    slug,
    lang: DEFAULT_LANGUAGE,
    url: guideUrlForSlug(slug),
    outputPath: guideOutputPathFor(slug)
}));
const GUIDE_HUBS = [{ lang: DEFAULT_LANGUAGE, url: GUIDES_HUB_URL, outputPath: guideHubOutputPath() }];

// Extra non-page URLs for IndexNow. Not added to the sitemap (they are not HTML pages).
const ADDITIONAL_URLS = [`${SITE_URL}llms.txt`, `${SITE_URL}blog/feed.xml`];

// Expected JSON-LD types that should be present on each generated page.
// Keep these lists in sync with the structured data scripts of the templates.
const EXPECTED_JSON_LD_TYPES = [
    'MobileApplication',
    'Organization',
    'WebSite',
    'HowTo',
    'FAQPage',
    'BreadcrumbList'
];
const EXPECTED_GUIDE_JSON_LD_TYPES = ['Article', 'FAQPage', 'BreadcrumbList'];
const EXPECTED_GUIDES_HUB_JSON_LD_TYPES = ['CollectionPage', 'ItemList', 'BreadcrumbList'];
const BLOG_INDEX_JSON_LD_TYPES = ['CollectionPage', 'BreadcrumbList'];
const BLOG_POST_JSON_LD_TYPES = ['BlogPosting', 'BreadcrumbList'];

const INDEX_NOW_KEY = 'z1CYpveatbisfkh3cqp7ys73';

module.exports = {
    SITE_URL,
    URLS,
    DEFAULT_LANGUAGE,
    LANGUAGES,
    APP_ID,
    APP_STORE_URL,
    AUTHOR_URL,
    FOOTER_PRIVACY_URL,
    FOOTER_TERMS_URL,
    FOOTER_BLOG_URL,
    BLOG_POSTS_PER_PAGE,
    DEFAULT_OG_LOGO,
    SHARED_SITE_META,
    STRUCTURED_DATA,
    GUIDES_DIR,
    GUIDES_HUB_URL,
    GUIDE_LANGUAGES,
    GUIDE_URLS,
    GUIDE_HUBS,
    guideHubUrl,
    guideUrlForSlug,
    guideOutputPathFor,
    guideHubOutputPath,
    getGuideAlternates,
    getGuideHubAlternates,
    getGuideSlugs,
    EXPECTED_JSON_LD_TYPES,
    EXPECTED_GUIDE_JSON_LD_TYPES,
    EXPECTED_GUIDES_HUB_JSON_LD_TYPES,
    BLOG_INDEX_JSON_LD_TYPES,
    BLOG_POST_JSON_LD_TYPES,
    INDEX_NOW_KEY,
    ADDITIONAL_URLS
};
