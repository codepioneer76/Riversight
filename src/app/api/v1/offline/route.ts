import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { NAVIGATION_ITEMS } from '@/lib/constants';

export const dynamic = 'force-dynamic';

/** What a browser must keep to open the program without this server: its pages and program files, by the name of the build. Nothing private is named. */
export async function GET() {
  const root = path.join(process.cwd(), '.next');
  try {
    if (process.env.NODE_ENV !== 'production') throw new Error('Development');
    const build = (await readFile(path.join(root, 'BUILD_ID'), 'utf8')).trim();
    const files = (await readdir(path.join(root, 'static'), { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && !f.name.endsWith('.map')).map((f) => `/_next/static/${path.relative(path.join(root, 'static'), path.join(f.parentPath, f.name)).split(path.sep).join('/')}`);
    return Response.json({ build, pages: NAVIGATION_ITEMS.map((n) => n.path), files }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: { code: 'NOT_AVAILABLE', message: 'Only a built copy that runs from its own folder can be kept for use without a connection.' } }, { status: 404 });
  }
}
