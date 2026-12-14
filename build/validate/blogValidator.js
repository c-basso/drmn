const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const { SITE_URL, BLOG_POSTS_PER_PAGE } = require('../constants');
const { auditBlogPost } = require('./blogPostContentQuality');

const UNSAFE_XML_AMP = /&(?!amp;|lt;|gt;|quot;|apos;|#x?[0-9a-fA-F]+;)/;

function validateXmlWithXmllint(filePath) {
    const result = spawnSync('xmllint', ['--noout', filePath], { encoding: 'utf8' });
    if (result.error?.code === 'ENOENT') {
        return { ok: true, skipped: true };
    }
    if (result.status === 0) {
        return { ok: true };
    }
    const message = (result.stderr || result.stdout || '').trim();
    return { ok: false, error: message || 'xmllint failed' };
}

function decodeXmlEntities(value) {
    return String(value)
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'");
}

function extractRssItems(xml) {
    const items = [];
    const itemRe = /<item>([\s\S]*?)<\/item>/gi;
    let match;
    while ((match = itemRe.exec(xml)) !== null) {
        const block = match[1];
        const pick = (tag) => {
            const cdata = block.match(new RegExp(`<${tag}><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, 'i'));
            if (cdata) {
                return cdata[1].trim();
            }
            const plain = block.match(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'i'));
            return plain ? decodeXmlEntities(plain[1].trim()) : null;
        };
        items.push({
            title: pick('title'),
            link: pick('link'),
            guid: pick('guid'),
            pubDate: pick('pubDate'),
            description: pick('description')
        });
    }
    return items;
}

function validateBlogRss(feedPath, posts) {
    const errors = [];
    const warnings = [];

    if (!fs.existsSync(feedPath)) {
        return { ok: false, errors: [`missing RSS feed: ${feedPath}`], warnings: [] };
    }

    const xml = fs.readFileSync(feedPath, 'utf8');

    if (UNSAFE_XML_AMP.test(xml)) {
        errors.push('RSS contains unescaped ampersands (& must be &amp;)');
    }

    const xmlCheck = validateXmlWithXmllint(feedPath);
    if (!xmlCheck.ok) {
        errors.push(`invalid RSS XML: ${xmlCheck.error}`);
    } else if (xmlCheck.skipped) {
        warnings.push('xmllint not available; skipped strict XML parse (basic checks only)');
    }

    for (const tag of ['<rss', '<channel>', '<title>', '<link>', '<description>', '<language>']) {
        if (!xml.includes(tag)) {
            errors.push(`RSS missing required element: ${tag}`);
        }
    }

    const atomSelf = /<atom:link\b[^>]*\brel=["']self["'][^>]*>/i.test(xml);
    if (!atomSelf) {
        errors.push('RSS missing atom:link rel="self"');
    }

    const items = extractRssItems(xml);
    if (items.length !== posts.length) {
        errors.push(`RSS item count mismatch: expected ${posts.length}, got ${items.length}`);
    }

    for (const post of posts) {
        const item = items.find((entry) => entry.link === post.canonical);
        if (!item) {
            errors.push(`RSS missing item for post: ${post.slug}`);
            continue;
        }
        if (!item.title || item.title !== post.title) {
            errors.push(`RSS item title mismatch for post: ${post.slug}`);
        }
        if (!item.pubDate) {
            errors.push(`RSS item missing pubDate for post: ${post.slug}`);
        }
        if (!item.description) {
            errors.push(`RSS item missing description for post: ${post.slug}`);
        }
    }

    return { ok: errors.length === 0, errors, warnings };
}

function validateBlogPostSources(projectRoot, posts) {
    const errors = [];
    const warnings = [];
    const postsDir = path.join(projectRoot, 'build', 'blog', 'posts');

    for (const post of posts) {
        const filePath = path.join(postsDir, `${post.slug}.json`);
        if (!fs.existsSync(filePath)) {
            errors.push(`missing source JSON for post: ${post.slug}`);
            continue;
        }

        const source = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const audit = auditBlogPost(source, {
            otherPosts: posts.map((p) => ({ slug: p.slug, title: p.title }))
        });

        if (audit.critical.length > 0) {
            errors.push(`post "${post.slug}": ${audit.critical.join('; ')}`);
        }

        for (const item of audit.quality) {
            warnings.push(`post "${post.slug}" quality: ${item}`);
        }
        for (const item of audit.warnings) {
            warnings.push(`post "${post.slug}": ${item}`);
        }
    }

    return { ok: errors.length === 0, errors, warnings };
}

/** Posts of build/blog/posts/, newest first — the order of the feed. */
function loadPosts(projectRoot) {
    const postsDir = path.join(projectRoot, 'build', 'blog', 'posts');
    if (!fs.existsSync(postsDir)) {
        return [];
    }
    return fs.readdirSync(postsDir)
        .filter((name) => name.endsWith('.json'))
        .map((name) => JSON.parse(fs.readFileSync(path.join(postsDir, name), 'utf8')))
        .map((post) => ({ ...post, canonical: `${SITE_URL}blog/${post.slug}/` }))
        .sort((a, b) => b.datePublished.localeCompare(a.datePublished) || a.slug.localeCompare(b.slug));
}

/**
 * What `website-deploy validate` does not look at: the RSS feed and the quality rules for post sources.
 * The blog pages themselves (meta tags, JSON-LD, links, sitemap) are checked by `website-deploy validate`.
 */
async function validateBlog() {
    const projectRoot = path.join(__dirname, '..', '..');
    const posts = loadPosts(projectRoot);

    if (posts.length === 0) {
        console.log('ℹ️  No blog posts — skipping blog validation');
        return { ok: true, skipped: true };
    }

    const totalPages = Math.max(1, Math.ceil(posts.length / BLOG_POSTS_PER_PAGE));
    console.log(`Validating blog (${posts.length} post(s), ${totalPages} index page(s)): RSS feed and post sources...`);

    const rssResult = validateBlogRss(path.join(projectRoot, 'blog', 'feed.xml'), posts);
    if (rssResult.ok) {
        console.log(`  blog/feed.xml: OK (${posts.length} item(s))`);
        rssResult.warnings.forEach((warning) => console.log(`    ⚠️  ${warning}`));
    }

    const contentQualityResult = validateBlogPostSources(projectRoot, posts);
    if (contentQualityResult.ok) {
        console.log(`  blog/post-sources: OK (${posts.length} JSON file(s))`);
        contentQualityResult.warnings.forEach((warning) => console.log(`    ⚠️  ${warning}`));
    }

    const allOk = rssResult.ok && contentQualityResult.ok;
    if (!allOk) {
        console.error('\n❌ Blog validation failed:');
        if (!rssResult.ok) {
            console.error('\n- blog/feed.xml');
            rssResult.errors.forEach((error) => console.error(`  ❌ ${error}`));
        }
        if (!contentQualityResult.ok) {
            console.error('\n- blog post source JSON');
            contentQualityResult.errors.forEach((error) => console.error(`  ❌ ${error}`));
        }
    } else {
        console.log('\n✅ Blog validation OK: RSS feed and post sources');
    }

    return { ok: allOk, rssResult, contentQualityResult };
}

// npm run blog:validate — after `website-deploy build`.
if (require.main === module) {
    validateBlog()
        .then((result) => process.exit(result.ok ? 0 : 1))
        .catch((error) => {
            console.error('Unexpected error while validating the blog:', error);
            process.exit(1);
        });
}

module.exports = {
    validateBlog,
    validateBlogRss
};
