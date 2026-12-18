import fs from 'fs';
import path from 'path';
import { ARTICLES_DIR, PICS_DIR, extractField, extractFirstPic } from './articleMeta';

const BUILD_DIR = path.resolve(__dirname, '..', 'build');
const OG_DIR = path.join(BUILD_DIR, 'og');

interface OgEntry {
    title: string;
    description: string;
    image: string;
    createdDate?: string;
    termName?: string;
    termDescription?: string;
}

const allDataSource = fs.readFileSync(path.join(ARTICLES_DIR, 'allData.tsx'), 'utf-8');
const importMatches = [...allDataSource.matchAll(/import\s+\w+\s+from\s+['"]\.\/([\w]+)['"]/g)];
const articleFiles = importMatches.map(m => m[1] + '.tsx');

fs.mkdirSync(OG_DIR, { recursive: true });

const manifest: Record<string, OgEntry> = {};

for (const file of articleFiles) {
    const filePath = path.join(ARTICLES_DIR, file);
    if (!fs.existsSync(filePath)) continue;

    const source = fs.readFileSync(filePath, 'utf-8');

    let route = extractField(source, 'route');
    if (!route) continue;
    if (!route.startsWith('/')) route = '/' + route;

    const title = extractField(source, 'title');
    if (!title) continue;

    const pic = extractField(source, 'ogImage') || extractFirstPic(source);
    if (!pic) continue;

    const description = extractField(source, 'abstract') || extractField(source, 'caption') || title;

    const srcImage = path.join(PICS_DIR, pic);
    if (!fs.existsSync(srcImage)) {
        console.warn(`[og] image not found: ${srcImage}, skipping ${route}`);
        continue;
    }

    fs.copyFileSync(srcImage, path.join(OG_DIR, pic));

    manifest[route] = {
        title,
        description,
        image: `/og/${pic}`,
        createdDate: extractField(source, 'createdDate'),
        termName: extractField(source, 'termName'),
        termDescription: extractField(source, 'termDescription'),
    };
}

fs.writeFileSync(path.join(BUILD_DIR, 'og-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`[og] generated manifest with ${Object.keys(manifest).length} entries`);
