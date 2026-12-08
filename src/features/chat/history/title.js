// Titolo di una chat archiviata: le prime parole della prima query (funzione pura)
export const CHAT_TITLE_WORDS = 6;

export const chatTitle = (query, maxWords = CHAT_TITLE_WORDS) => {
  const words = `${query ?? ''}`.trim().split(/\s+/).filter(Boolean);
  const head = words.slice(0, maxWords).join(' ');

  return words.length > maxWords ? `${head}…` : head;
};
