// After domain verification, paste codes from Search Console / Bing Webmaster Tools.
// ChatGPT Search uses Bing — submit sitemap at https://www.bing.com/webmasters
const GOOGLE_SITE_VERIFICATION = ''; // verified by DNS TXT record
const MS_VALIDATE = 'E15B500A4986A32DDDF23064D5A94A0F';
// Paste GA4 measurement ID (G-XXXXXXXXXX) to enable Google Analytics.
const GA_MEASUREMENT_ID = '';

const SITE_URL = 'https://drmn.xyz/';
const DEFAULT_LANGUAGE = 'en';

const { buildOgLocaleMap, getHreflangCode } = require('./locales');

const APP_ID = '6746480683';
const APP_STORE_URL = `https://apps.apple.com/app/id${APP_ID}`;
const AUTHOR_URL = 'https://apps.apple.com/developer/id1239180595';

const FOOTER_PRIVACY_URL = '/privacy.html';
const FOOTER_TERMS_URL = '/terms.html';
const FOOTER_BLOG_URL = '/blog/';

const BLOG_POSTS_PER_PAGE = 10;

const DEFAULT_OG_LOGO = `${SITE_URL}img/logo.webp`;

// Retired locale paths that should 301-redirect to the default site (no hreflang entry).
const STALE_LOCALE_REDIRECTS = {
    ta: SITE_URL
};

// Retired/merged blog posts → where they now live. build-blog writes a noindex redirect page for each
// (GitHub Pages has no server-side 301s). Source JSON for merged posts is kept in build/blog/retired/.
const BLOG_REDIRECTS = {
    'layered-sound-blends-for-sleep-focus': '/blog/layered-sound-sleep-focus/',
    'layered-sound-tactics-for-sleep-and-focus': '/blog/layered-sound-sleep-focus/',
    // 2026-10-10 cannibalization cleanup (see gsc/index-status.csv)
    'can-white-noise-help-you-sleep-better': '/blog/white-noise-for-sleep/',
    'why-white-noise-sleep': '/blog/white-noise-for-sleep/',
    'sleep-sound-guide': '/blog/white-noise-machine-guide/',
    'sleep-sound-machine-guide': '/blog/white-noise-machine-guide/',
    'best-sound-machine-for-sleep': '/guides/sound-machine-app/',
    'rain-sounds-for-sleep': '/guides/rain-sounds-for-sleeping/',
    // 2026-11-21 consolidation: 40 → 27 blog/guide pages (most were "Discovered – not indexed")
    'sleep-sounds-basics': '/blog/white-noise-for-sleep/',
    'auditory-distractions-and-sleep-latency': '/blog/white-noise-for-sleep/',
    'sound-volume-sleep-quality': '/blog/white-noise-machine-guide/',
    'the-science-of-sound-for-focus': '/blog/sound-masking-focus-open-office/',
    'dynamic-multi-noise-sleep-sessions': '/blog/layered-sound-sleep-focus/',
    'combining-sounds-for-sleep-focus': '/blog/layered-sound-sleep-focus/',
    'theta-wave-audio-for-sleep-focus': '/blog/binaural-beats-sleep-focus/',
    'sleep-music-what-actually-works': '/guides/best-sounds-for-sleep/',
    'choose-sleep-sounds-by-stage': '/guides/best-sounds-for-sleep/',
    'adaptive-soundscapes-for-shift-workers': '/blog/sound-frequency-circadian-rhythms/',
    'sound-machine-for-baby-sleep': '/guides/white-noise-for-babies/'
};

// Retired/merged guides → where they now live. Source JSON is kept in build/guides/retired/.
const GUIDE_REDIRECTS = {
    'sleep-sounds-with-timer': '/blog/all-night-sleep-sounds-vs-timer/',
    'deep-sleep-sounds': '/blog/pink-noise-for-deep-sleep/'
};

const FEATURED_BLOG_SLUGS = [
    'drmn-vs-calm-sleep-sounds',
    'bettersleep-alternative-iphone',
    'best-white-noise-apps-iphone-compared',
    'white-noise-for-sleep'
];

// Shipped locales are active; uncomment a line after adding build/<code>.json.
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
    'no',   // Norsk (html lang: nb)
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

const URLS = LANGUAGES.map((slug) => ({
    slug,
    lang: getHreflangCode(slug),
    url: slug === DEFAULT_LANGUAGE ? SITE_URL : `${SITE_URL}${slug}/`
}));

const OG_LOCALE_BY_LANGUAGE = buildOgLocaleMap(LANGUAGES);

const CANONICAL_URL_BY_LANGUAGE = new Map(
    LANGUAGES.map((slug) => [slug, slug === DEFAULT_LANGUAGE ? SITE_URL : `${SITE_URL}${slug}/`])
);

// Extra non-page URLs for IndexNow. Not added to sitemaps (llms.txt is not an HTML page).
const ADDITIONAL_URLS = [`${SITE_URL}llms.txt`];

// Expected JSON-LD types that should be present on each generated page.
// Keep this list in sync with `build/template.html` structured data scripts.
const EXPECTED_JSON_LD_TYPES = [
    'MobileApplication',
    'Organization',
    'WebSite',
    'HowTo',
    'FAQPage',
    'BreadcrumbList'
];

const INDEX_NOW_KEY = 'z1CYpveatbisfkh3cqp7ys73';

// https://www.indexnow.org/searchengines.json
const INDEX_NOW_ENGINES = [
    'indexnow.yep.com',
    'search.seznam.cz',
    'searchadvisor.naver.com',
    'indexnow.amazonbot.amazon',
    'api.indexnow.org',
    'yandex.com',
    'bing.com'
];

const BLOG_INDEX_JSON_LD_TYPES = ['CollectionPage', 'BreadcrumbList'];
const BLOG_POST_JSON_LD_TYPES = ['BlogPosting', 'BreadcrumbList'];

const YANDEX_METRIKA_SNIPPET = `  
<!-- Yandex.Metrika counter -->
<script type="text/javascript">
    (function(m,e,t,r,i,k,a){
        m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
        m[i].l=1*new Date();
        for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
        k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
    })(window, document,'script','https://mc.yandex.ru/metrika/tag.js', 'ym');

    ym(102522439, 'init', {clickmap:true, referrer: document.referrer, url: location.href, accurateTrackBounce:true, trackLinks:true});
</script>
<noscript><div><img src="https://mc.yandex.ru/watch/102522439" style="position:absolute; left:-9999px;" alt="" /></div></noscript>
<!-- /Yandex.Metrika counter -->


`;

function getGa4Snippet() {
    if (!GA_MEASUREMENT_ID) {
        return '';
    }
    return `  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', '${GA_MEASUREMENT_ID}');
  </script>`;
}

function getAnalyticsContext() {
    return {
        yandex_metrika: YANDEX_METRIKA_SNIPPET,
        ga4: getGa4Snippet()
    };
}

module.exports = {
    GOOGLE_SITE_VERIFICATION,
    MS_VALIDATE,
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
    GA_MEASUREMENT_ID,
    STALE_LOCALE_REDIRECTS,
    FEATURED_BLOG_SLUGS,
    BLOG_REDIRECTS,
    GUIDE_REDIRECTS,
    OG_LOCALE_BY_LANGUAGE,
    CANONICAL_URL_BY_LANGUAGE,
    EXPECTED_JSON_LD_TYPES,
    BLOG_INDEX_JSON_LD_TYPES,
    BLOG_POST_JSON_LD_TYPES,
    INDEX_NOW_KEY,
    INDEX_NOW_ENGINES,
    ADDITIONAL_URLS,
    YANDEX_METRIKA_SNIPPET,
    getGa4Snippet,
    getAnalyticsContext
};
