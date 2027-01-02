type SavedDraft = { step: number; answers: Record<string, number[]> };

/**
 * Lê o rascunho do diagnóstico guardado nesta aba, ou null se nada foi começado.
 * É para ler uma vez, ao abrir: depois disso a página passa a salvar por cima.
 */
export function readDraft<T extends SavedDraft>(storageKey: string): T | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(storageKey) || 'null') as T | null;
    if (!draft || (draft.step === 0 && Object.keys(draft.answers).length === 0)) return null;

    // O JSON guarda pergunta pulada como null, que a tela contaria como respondida.
    for (const sectorAnswers of Object.values(draft.answers)) {
      sectorAnswers.forEach((answer, index) => {
        if (answer === null) delete sectorAnswers[index];
      });
    }
    return draft;
  } catch {
    return null;
  }
}
