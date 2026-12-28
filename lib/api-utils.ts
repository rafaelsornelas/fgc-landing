import { isIP } from 'node:net';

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

/**
 * IP de quem está acessando, para contar as requisições de cada visitante.
 *
 * O Cloudflare informa o IP em `cf-connecting-ip`. Sem ele, vale o último endereço de
 * `x-forwarded-for`, escrito pelo proxy mais próximo; os anteriores vêm de quem pediu.
 */
export function getClientIp(request: Request): string {
    const candidates = [
        request.headers.get('cf-connecting-ip'),
        request.headers.get('x-forwarded-for')?.split(',').pop(),
    ];
    return candidates.map((value) => value?.trim() ?? '').find((value) => isIP(value)) ?? 'unknown';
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
