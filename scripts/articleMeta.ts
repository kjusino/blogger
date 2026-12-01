/**
 * Build-time article metadata, read straight from the article source files.
 *
 * Articles are JSX modules (src/articles/*.tsx) that import images, CSS and
 * React, so the build scripts don't import them. They pull the plain string
 * fields out of the source with regexes instead. Shared by the OG-tag
 * generator and the RSS feed generator so both read posts the same way.
 */
import fs from 'fs';
import path from 'path';

export const ARTICLES_DIR = path.resolve(__dirname, '..', 'src', 'articles');
export const PICS_DIR = path.join(ARTICLES_DIR, 'pics');

export interface ArticleMeta {
    file: string;
    route: string; // always starts with '/'
    title?: string;
    abstract?: string;
    caption?: string;
    createdDate?: string; // 'YYYY-MM-DD'
    hidden: boolean;
    firstPic?: string;
}

export function extractField(source: string, field: string): string | undefined {
    // Match field: 'value' or field: "value", handling embedded quotes of the other type
    const doubleQuoted = new RegExp(`${field}:\\s*"([^"]+)"`);
    const singleQuoted = new RegExp(`${field}:\\s*'([^']+)'`);

    // Also handle multi-line: field:\n        "value"
    const doubleMulti = new RegExp(`${field}:\\s*\\n\\s*"([^"]+)"`);
    const singleMulti = new RegExp(`${field}:\\s*\\n\\s*'([^']+)'`);

    for (const re of [doubleQuoted, singleQuoted, doubleMulti, singleMulti]) {
        const m = source.match(re);
        if (m) return m[1];
    }

    return undefined;
}

export function extractFirstPic(source: string): string | undefined {
    const m = source.match(/pics:\s*\[['"]([^'"]+)['"]/);
    return m ? m[1] : undefined;
}

/** Every article registered in allData.tsx, in registration order. */
export function loadArticleMeta(): ArticleMeta[] {
    const allDataSource = fs.readFileSync(path.join(ARTICLES_DIR, 'allData.tsx'), 'utf-8');
    const importMatches = [...allDataSource.matchAll(/import\s+\w+\s+from\s+['"]\.\/([\w]+)['"]/g)];
    const out: ArticleMeta[] = [];

    for (const m of importMatches) {
        const file = m[1] + '.tsx';
        const filePath = path.join(ARTICLES_DIR, file);
        if (!fs.existsSync(filePath)) continue;
        const source = fs.readFileSync(filePath, 'utf-8');

        let route = extractField(source, 'route');
        if (!route) continue;
        if (!route.startsWith('/')) route = '/' + route;

        out.push({
            file,
            route,
            title: extractField(source, 'title'),
            abstract: extractField(source, 'abstract'),
            caption: extractField(source, 'caption'),
            createdDate: extractField(source, 'createdDate'),
            hidden: /hidden:\s*true/.test(source),
            firstPic: extractFirstPic(source),
        });
    }
    return out;
}
