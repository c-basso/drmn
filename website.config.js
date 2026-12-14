/**
 * Build and deploy settings of drmn.xyz for the shared `website-deploy` tool
 * (see its README.md; the tool is a global command, not a dependency of this repository).
 */
const fs = require('fs');
const path = require('path');
const site = require('./build/constants');

const { SITE_URL, BLOG_POSTS_PER_PAGE } = site;

/** Hand-written pages in the site root: added to the sitemap after the generated pages. */
const LEGAL_PAGES = ['privacy.html', 'terms.html', 'about.html'];

function sitemapExtra() {
    return LEGAL_PAGES.map((name) => ({
        loc: `${SITE_URL}${name}`,
        lastmod: fs.statSync(path.join(__dirname, name)).mtime.toISOString().slice(0, 10),
        priority: '0.5'
    }));
}

const robots = `
User-agent: *
Allow: /
# Source code, tooling and internal notes served by GitHub Pages — not site content
Disallow: /build/
Disallow: /tasks/
Disallow: /scripts/
Disallow: /.claude/
Disallow: /*.md$
Disallow: /*.csv$
Disallow: /package.json
Disallow: /load-env.js
Disallow: /website.config.js
Disallow: /urls.txt

Sitemap: ${SITE_URL}sitemap.xml
`;

module.exports = {
    sitemapExtra,
    robots,
    build: {
        site,
        siteName: 'DRMN',
        // Sections that are not translated yet are shown in English, the guide section included.
        noFallbackTopLevelKeys: [],
        ogLocaleByLanguage: { pt: 'pt_BR' },
        languageNames: { zh: '中文' },
        webManifest: false,
        // Blog: build/blog/ (blog.json, posts/, images/, templates) → /blog/. `featured`: posts linked from every home page.
        blog: {
            postsPerPage: BLOG_POSTS_PER_PAGE,
            featured: [
                'drmn-vs-calm-sleep-sounds',
                'bettersleep-alternative-iphone',
                'best-white-noise-apps-iphone-compared',
                'white-noise-for-sleep'
            ]
        },
        // Guides exist in English only: every language links to them. The footer lists the guides with "in_footer": true.
        guidesFromDefaultLanguage: true,
        footerGuidesMarked: true
    }
};
