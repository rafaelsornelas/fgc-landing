import { BlockList, isIP } from 'node:net';

interface RateLimitEntry {
    count: number;
    resetAt: number;
    blockedUntil?: number;
}

export function createRateLimiter(
    max: number,
    windowMs: number,
    blockDurationMs = windowMs
) {
    const store = new Map<string, RateLimitEntry>();

    setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of store) {
            if (now > entry.resetAt && (!entry.blockedUntil || now > entry.blockedUntil)) {
                store.delete(key);
            }
        }
    }, windowMs * 2);

    return function check(ip: string): { limited: boolean; retryAfter?: number } {
        const now = Date.now();
        const entry = store.get(ip);

        if (entry?.blockedUntil && now < entry.blockedUntil) {
            return { limited: true, retryAfter: Math.ceil((entry.blockedUntil - now) / 1000) };
        }

        if (!entry || now > entry.resetAt) {
            store.set(ip, { count: 1, resetAt: now + windowMs });
            return { limited: false };
        }

        entry.count++;

        if (entry.count > max) {
            entry.blockedUntil = now + blockDurationMs;
            return { limited: true, retryAfter: Math.ceil(blockDurationMs / 1000) };
        }

        return { limited: false };
    };
}

/** Endereços do Cloudflare, publicados em https://www.cloudflare.com/ips/ */
const CLOUDFLARE_RANGES = [
    '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18',
    '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17',
    '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
    '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32',
    '2a06:98c0::/29', '2c0f:f248::/32',
];

const ipFamily = (ip: string) => (isIP(ip) === 6 ? 'ipv6' : 'ipv4');

const cloudflare = new BlockList();
for (const range of CLOUDFLARE_RANGES) {
    const [network, prefix] = range.split('/');
    cloudflare.addSubnet(network, Number(prefix), ipFamily(network));
}

/**
 * IP de quem está acessando, para contar as requisições de cada visitante.
 *
 * O último endereço de `x-forwarded-for` é de quem conectou no servidor. Quando é o
 * Cloudflare, o IP do visitante vem em `cf-connecting-ip`.
 */
export function getClientIp(request: Request): string {
    const peer = request.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'unknown';
    if (!cloudflare.check(peer, ipFamily(peer))) return peer;
    return request.headers.get('cf-connecting-ip')?.trim() || peer;
}

type JsonBody =
    | { ok: true; data: Record<string, unknown> }
    | { ok: false; status: 400 | 413; error: string };

/** Lê o corpo em JSON, guardando no máximo `maxBytes`. */
export async function readJsonBody(request: Request, maxBytes: number): Promise<JsonBody> {
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = request.body?.getReader();
    while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        // O excesso é descartado, mas lido até o fim: com o corpo pela metade, a conexão
        // com o proxy ficaria presa e derrubaria a requisição seguinte.
        if (size <= maxBytes) chunks.push(value);
    }
    if (size > maxBytes) return { ok: false, status: 413, error: 'Os dados enviados passam do tamanho permitido.' };

    try {
        const data: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (data && typeof data === 'object' && !Array.isArray(data)) return { ok: true, data: data as Record<string, unknown> };
    } catch {
        // não é JSON: responde como inválido
    }
    return { ok: false, status: 400, error: 'Dados inválidos' };
}

export function validateEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validateWhatsApp(phone: string): boolean {
    const cleaned = phone.replace(/\D/g, '');
    return cleaned.length >= 10 && cleaned.length <= 13;
}

export function sanitize(str: string, maxLen = 200): string {
    return str.trim().slice(0, maxLen);
}
