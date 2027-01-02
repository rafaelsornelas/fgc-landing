import { NextResponse } from 'next/server';
import PocketBase from 'pocketbase';
import { createRateLimiter, getClientIp, readJsonBody, sanitize, validateEmail, validateWhatsApp } from '../../../lib/api-utils';

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW = 60 * 1000;
const checkRateLimit = createRateLimiter(RATE_LIMIT_MAX, RATE_LIMIT_WINDOW);
const MAX_BODY_BYTES = 10 * 1024;

export async function POST(request: Request) {
    try {
        const rl = checkRateLimit(getClientIp(request));
        if (rl.limited) {
            return NextResponse.json(
                { error: 'Muitas requisições. Tente novamente em instantes.' },
                { status: 429, headers: { 'Retry-After': String(rl.retryAfter ?? 60) } }
            );
        }

        const body = await readJsonBody(request, MAX_BODY_BYTES);
        if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
        const data = body.data;

        // Validate required fields
        const name = typeof data.name === 'string' ? sanitize(data.name) : '';
        const email = typeof data.email === 'string' ? sanitize(data.email) : '';
        const whatsapp = typeof data.whatsapp === 'string' ? sanitize(data.whatsapp) : '';

        if (!name || name.length < 2) {
            return NextResponse.json({ error: 'Nome inválido' }, { status: 400 });
        }

        if (!email || !validateEmail(email)) {
            return NextResponse.json({ error: 'E-mail inválido' }, { status: 400 });
        }

        if (!whatsapp || !validateWhatsApp(whatsapp)) {
            return NextResponse.json({ error: 'WhatsApp inválido' }, { status: 400 });
        }

        const pbUrl = process.env.POCKETBASE_URL;
        if (!pbUrl) {
            console.error('❌ POCKETBASE_URL não configurada');
            return NextResponse.json({ error: 'Erro de configuração do servidor' }, { status: 500 });
        }

        // O contato vai para a mesma coleção do diagnóstico, que a FGC vê no sistema. A `versao`
        // avisa que a pessoa ainda não respondeu: sem ela, o sistema contaria uma nota zero.
        try {
            const pb = new PocketBase(pbUrl);
            await pb.collection('diagnosticos').create({ nome: name, email, whatsapp, versao: 'contato' });
        } catch (pbError) {
            console.error('❌ Erro ao salvar o contato no PocketBase:', pbError);
            return NextResponse.json({ error: 'Erro ao enviar. Tente novamente.' }, { status: 500 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Contact API error:', error);
        return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
    }
}