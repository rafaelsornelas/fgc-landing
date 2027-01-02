/** Leva o contato da página inicial ao diagnóstico sem passar pelo endereço da página, que o Analytics e o Clarity registram. */
const STORAGE_KEY = 'fgc_contato';

type HomeContact = { name: string; email: string; whatsapp: string };

export function saveHomeContact({ name, email, whatsapp }: HomeContact) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ name, email, whatsapp }));
  } catch {
    // Sem armazenamento, o diagnóstico pede os dados de novo.
  }
}

export function readHomeContact(): HomeContact | null {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null') as HomeContact | null;
  } catch {
    return null;
  }
}

export function clearHomeContact() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignora indisponibilidade de sessionStorage.
  }
}
