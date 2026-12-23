// Stride OS with a made-up workspace in a temporary folder, connected to the local portal. Michelle's data is never opened.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LOCAL_SECRET } from '../../tools/local/server.ts';

const app = path.join(process.env.STRIDE_OS || '', 'stride-talent-workspace');
if (!fs.existsSync(path.join(app, 'src', 'portals'))) throw new Error('Set STRIDE_OS to the folder of os-stride-ai.');
const from = (file: string) => import(pathToFileURL(path.join(app, file)).href);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'byb-with-os-'));
process.env.STRIDE_DATA_DIR = path.join(dir, 'workspace-data');
process.env.STRIDE_PORTAL_CONNECTION = path.join(dir, 'connection.json');
fs.mkdirSync(process.env.STRIDE_DATA_DIR);
fs.writeFileSync(process.env.STRIDE_PORTAL_CONNECTION, JSON.stringify({ url: 'http://127.0.0.1:5430', sites: { maraquill: 'http://127.0.0.1:5430' }, secretKey: LOCAL_SECRET }));

const { emptyWorkspace } = await from('src/schema.js');
const { EMPTY_CREATOR } = await from('src/data.js');
const { EMPTY_BRAND, EMPTY_DEAL, EMPTY_OUTREACH } = await from('src/crm/model.js');
const { RELATIONSHIPS } = await from('src/talent/model.js');
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const made = { createdAt: `${day(-20)}T10:00:00Z`, updatedAt: `${day(-20)}T10:00:00Z` };
const creator = { ...EMPTY_CREATOR, ...made, id: 'c-mara', firstName: 'Mara', lastName: 'Quill', email: 'mara@demo.test', instagram: 'https://www.instagram.com/maraquill/', relationship: RELATIONSHIPS[0] };
// Somebody else for the pictures of every look, so the two tests don't get in each other's way.
const other = { ...creator, id: 'c-ivo', firstName: 'Ivo', lastName: 'Lark', email: 'ivo@demo.test', instagram: 'https://www.instagram.com/ivolark/' };
const his = { creatorId: 'c-ivo', creatorName: 'Ivo Lark' };
const brands = ['Tin Lantern', 'Oak & Fern', 'Plum Post'].map((name, i) => ({ ...EMPTY_BRAND, ...made, id: `b-${i}`, name, industry: ['Home', 'Garden', 'Stationery'][i] }));
const letter = (i: number, over: object) => ({ ...EMPTY_OUTREACH, ...made, id: `o-${i}`, creatorId: 'c-mara', creatorName: 'Mara Quill', brandId: `b-${i}`, brandName: brands[i].name, notes: 'PRIVATE note', pitch: 'PRIVATE pitch', ...over });
const workspace = {
  ...emptyWorkspace(), creators: [creator, other], brands,
  outreach: [letter(0, { stage: 'First follow-up', sentOn: day(-6), firstFollowUpOn: day(-1) }), letter(1, { stage: 'Draft prepared' }),
    ...[0, 1, 2].map((i) => letter(i, { ...his, id: `o-ivo-${i}`, stage: ['First follow-up', 'Draft prepared', 'Sent'][i], sentOn: i === 1 ? '' : day(-6) }))],
  deals: [{ ...EMPTY_DEAL, ...made, id: 'd-2', creatorId: 'c-mara', creatorName: 'Mara Quill', brandId: 'b-2', brandName: 'Plum Post', campaign: 'A year on paper', stage: 'Pending creator approval', direction: 'Inbound', currency: 'GBP', initialOffer: '800', minimum: '700', agreed: '950', notes: 'PRIVATE note' }],
};
fs.writeFileSync(path.join(process.env.STRIDE_DATA_DIR, 'workspace.json'), JSON.stringify({ app: 'stride-talent-workspace', format: 'browser-storage', version: 1, savedAt: new Date().toISOString(), data: { 'stride-talent-workspace:v1': JSON.stringify(workspace) } }));

const { createServer } = await from('node_modules/vite/dist/node/index.js');
const server = await createServer({ root: app, cacheDir: path.join(app, 'node_modules', '.vite-portal-test'), server: { port: Number(process.argv[2]), strictPort: true }, logLevel: 'error' });
await server.listen();
console.log('ready');
