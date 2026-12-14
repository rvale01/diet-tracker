// POST /api/wallet/<key>: card payments from the iPhone Wallet shortcut, logged on the Money page (see server/wallet.ts).
// The shortcut sends JSON { merchant, amount, card?, name? } (or { text } with a bank notification's text) and gets one line back
// to show as a notification. The link is in Settings → Wallet shortcut; vercel.json rewrites /api/wallet/<key> here.
import { verifyWallet } from '../server/auth.js';
import { logPayment, type Payment } from '../server/wallet.js';

function keyOf(req: Request): string | null {
  const url = new URL(req.url, 'http://localhost');
  return url.searchParams.get('key') || url.pathname.match(/^\/api\/wallet\/([^/]+)/)?.[1] || null;
}

async function bodyOf(req: Request): Promise<Payment> {
  const raw = (await req.text()).slice(0, 5000);
  const type = req.headers.get('content-type') ?? '';
  if (type.includes('json') || /^\s*\{/.test(raw)) { try { const b = JSON.parse(raw); return b && typeof b === 'object' ? b : {}; } catch { return {}; } }
  if (type.includes('form')) return Object.fromEntries(new URLSearchParams(raw));
  return { text: raw };
}

const reply = (text: string, status = 200) => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });

export async function POST(req: Request): Promise<Response> {
  if (!(await verifyWallet(keyOf(req)))) return reply('Unknown link. Copy it again from Settings → Wallet shortcut on your dashboard.', 401);
  try {
    return reply((await logPayment(await bodyOf(req))).message);
  } catch (e) {
    console.error('wallet', e);
    return reply('The dashboard could not log that payment. Try again in a minute.', 500);
  }
}

const notAllowed = () => new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
export const GET = notAllowed;
