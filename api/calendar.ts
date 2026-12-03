// GET /api/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD (signed in)
//  -> { events, familyBills, errors } from your own calendar links (Settings) and HomeHub.
import { unauthorized, verify } from '../server/auth.js';
import { calendarEvents } from '../server/calendar.js';

const KEY = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: Request): Promise<Response> {
  if (!(await verify(req))) return unauthorized();
  const q = new URL(req.url).searchParams;
  const fromKey = q.get('from') ?? '';
  const toKey = q.get('to') ?? '';
  if (!KEY.test(fromKey) || !KEY.test(toKey) || toKey < fromKey || Date.parse(toKey) - Date.parse(fromKey) > 400 * 86400000) {
    return Response.json({ error: 'Bad date range.' }, { status: 400 });
  }
  const { events, familyBills, errors } = await calendarEvents(fromKey, toKey);
  return Response.json({ events, familyBills, errors }, { headers: { 'cache-control': 'no-store' } });
}
