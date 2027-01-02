'use client';
import { useLayoutEffect } from 'react';
import Script from 'next/script';
import { GoogleAnalytics } from '@next/third-parties/google';
import { CLARITY_ID, GA_ID, getCookieChoice } from '@/lib/cookie-consent';
import { useIsBrowser } from '@/lib/use-is-browser';

/** Google Analytics e Microsoft Clarity. Não carregam para quem recusou os cookies. */
export default function Analytics() {
    const isBrowser = useIsBrowser();

    // Endereços antigos do diagnóstico trazem nome, e-mail e WhatsApp: saem antes de a medição ler a página.
    useLayoutEffect(() => {
        if (new URLSearchParams(window.location.search).has('whatsapp')) {
            window.history.replaceState(window.history.state, '', window.location.pathname);
        }
    }, []);

    if (!isBrowser || getCookieChoice() === 'declined') return null;

    // O teste no começo do Clarity cobre quem recusa antes de ele carregar.
    return (
        <>
            <GoogleAnalytics gaId={GA_ID} />
            <Script id="microsoft-clarity" strategy="lazyOnload">
                {`
                    (function(c,l,a,r,i,t,y){
                        if(c['ga-disable-${GA_ID}'])return;
                        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
                    })(window, document, "clarity", "script", "${CLARITY_ID}");
                `}
            </Script>
        </>
    );
}
