/** Escolha do aviso de cookies. Quem recusa não é medido pelo Google Analytics nem gravado pelo Clarity. */
export const GA_ID = 'G-JCH294WZL4';
export const CLARITY_ID = 'v4kbqjbrrx';

const STORAGE_KEY = 'fgc-cookie-consent';

type CookieChoice = 'accepted' | 'declined';

export function getCookieChoice(): CookieChoice | null {
  try {
    return localStorage.getItem(STORAGE_KEY) as CookieChoice | null;
  } catch {
    return null; // Navegador sem armazenamento: vale como quem ainda não escolheu.
  }
}

export function saveCookieChoice(choice: CookieChoice) {
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Sem armazenamento, a escolha vale só até a página recarregar.
  }
  if (choice === 'declined') stopTracking();
}

/** Para o que já carregou nesta página e apaga os cookies gravados antes da escolha. */
function stopTracking() {
  const tracking = window as unknown as { clarity?: (command: 'stop') => void; [gaDisable: `ga-disable-${string}`]: boolean };
  tracking[`ga-disable-${GA_ID}`] = true;
  tracking.clarity?.('stop');

  const domain = window.location.hostname.replace(/^www\./, '');
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0];
    if (/^_(ga|clck|clsk)/.test(name)) document.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}`;
  }
}
