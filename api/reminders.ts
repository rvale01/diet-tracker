// POST /api/reminders/<key>: open reminders from an iPhone Shortcuts automation (see server/reminders.ts).
// Same key as the Wallet link (Settings → iPhone shortcuts); vercel.json rewrites /api/reminders/<key> here.
import { verifyWallet } from '../server/auth.js';
import { readReminders, syncReminders } from '../server/reminders.js';

function keyOf(req: Request): string | null {
  const url = new URL(req.url, 'http://localhost');
  return url.searchParams.get('key') || url.pathname.match(/^\/api\/reminders\/([^/]+)/)?.[1] || null;
}

const reply = (text: string, status = 200) => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });

export async function POST(req: Request): Promise<Response> {
  if (!(await verifyWallet(keyOf(req)))) return reply('Unknown link. Copy it again from Settings → iPhone shortcuts on your dashboard.', 401);
  const raw = (await req.text()).slice(0, 200_000);
  let body: { text?: unknown; reminders?: unknown } = {};
  try { body = /^\s*[{[]/.test(raw) ? JSON.parse(raw) : { text: raw }; } catch { body = { text: raw }; }
  if (Array.isArray(body)) body = { reminders: body };
  const list = readReminders(body ?? {});
  if (!list) return reply('Send the reminders as "text" (one per line: Title || Due date || List).', 400);
  try {
    return reply(await syncReminders(list));
  } catch (e) {
    console.error('reminders', e);
    return reply('The dashboard could not save the reminders. Try again in a minute.', 500);
  }
}

const notAllowed = () => new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
export const GET = notAllowed;
