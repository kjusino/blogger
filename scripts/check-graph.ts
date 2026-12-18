/**
 * Fails the build when a blog post is missing from the knowledge graph.
 *
 * The graph on /blogs (src/components/Blogs.tsx) is a hand-written list of
 * nodes, so a new post in allData.tsx does not show up there on its own.
 * Every post that is registered, not hidden and not a page (NON_BLOG_ROUTES)
 * must have a node with the same `route`, and that node must be linked to at
 * least one theme. Runs first in `npm run build` and in the pre-commit hook.
 */
import fs from 'fs';
import path from 'path';
import { loadArticleMeta } from './articleMeta';
import { NON_BLOG_ROUTES } from '../src/resources/routes';

const blogsSource = fs.readFileSync(
    path.resolve(__dirname, '..', 'src', 'components', 'Blogs.tsx'),
    'utf-8',
);

// Post nodes in the graph: their id and route.
const nodeRe = /id:\s*'([^']+)'[^}]*?route:\s*'([^']+)'/g;
const graphRoutes = new Map<string, string>(); // route -> node id
for (const m of blogsSource.matchAll(nodeRe)) graphRoutes.set(m[2], m[1]);

// Node ids that some link points at.
const linkedIds = new Set(
    [...blogsSource.matchAll(/target:\s*'([^']+)'/g)].map((m) => m[1]),
);

const problems: string[] = [];
for (const a of loadArticleMeta()) {
    if (a.hidden || NON_BLOG_ROUTES.has(a.route)) continue;
    const id = graphRoutes.get(a.route);
    if (!id) {
        problems.push(
            `${a.file} (${a.route}) has no node in the knowledge graph. Add a post node and its theme links in src/components/Blogs.tsx.`,
        );
    } else if (!linkedIds.has(id)) {
        problems.push(
            `${a.file} (${a.route}) has a graph node '${id}' with no link. Link it to its theme(s) in RAW_LINKS in src/components/Blogs.tsx.`,
        );
    }
}

if (problems.length) {
    console.error('\n[graph] Blog posts missing from the knowledge graph:');
    for (const p of problems) console.error(`  - ${p}`);
    console.error('');
    process.exit(1);
}
console.log('[graph] every blog post is on the knowledge graph');
