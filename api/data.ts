// POST /api/data (signed in)
//   { op: 'all' }                  -> { version, data }
//   { op: 'version' }              -> { version }
//   { op: 'write', writes: [...] } -> { version }
//   { op: 'photos', ids: [...] }   -> { photos }  (wardrobe photos, up to 40 at a time)
//   { op: 'connector' }            -> { key }  (for the Claude connector link, see api/mcp.ts)
//   { op: 'wallet' }               -> { key }  (for the Wallet shortcut link, see api/wallet.ts)
import { connectorKey, unauthorized, verify, walletKey } from '../server/auth.js';
import { isCollection, readAll, readSome, version, write, type Write } from '../server/store.js';

export async function POST(req: Request): Promise<Response> {
  if (!(await verify(req))) return unauthorized();
  try {
    const body = await req.json();
    const headers = { 'cache-control': 'no-store' };
    if (body.op === 'all') return Response.json(await readAll(), { headers });
    if (body.op === 'version') return Response.json({ version: await version() }, { headers });
    if (body.op === 'photos') {
      const ids = (Array.isArray(body.ids) ? body.ids : []).filter((x: unknown) => typeof x === 'string' && x).slice(0, 40);
      return Response.json({ photos: await readSome<string>('garmentPhotos', ids) }, { headers });
    }
    if (body.op === 'connector') return Response.json({ key: await connectorKey() }, { headers });
    if (body.op === 'wallet') return Response.json({ key: await walletKey() }, { headers });
    if (body.op === 'write') {
      const writes: Write[] = Array.isArray(body.writes) ? body.writes : [];
      if (!writes.length || writes.length > 200) return Response.json({ error: 'Nothing to save.' }, { status: 400 });
      for (const w of writes) {
        if (!isCollection(w.col) || typeof w.id !== 'string' || !w.id || w.id.length > 100) {
          return Response.json({ error: 'Invalid write.' }, { status: 400 });
        }
        if (w.value !== undefined && w.value !== null && JSON.stringify(w.value).length > 50_000) {
          return Response.json({ error: 'Item too large.' }, { status: 400 });
        }
      }
      return Response.json({ version: await write(writes) }, { headers });
    }
    return Response.json({ error: 'Unknown operation.' }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : 'Server error' }, { status: 500 });
  }
}
