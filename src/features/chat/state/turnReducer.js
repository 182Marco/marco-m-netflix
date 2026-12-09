import { mergeMovies, prepareItems } from '../movies/mergeMovies.js';
import {
  addAttributions,
  addEntry,
  appendText,
  buildTurn,
  createMessage,
  markInterrupted,
  pruneEmptyTurnMessages,
  removeMessages,
  toggleOpen,
  updateMessage,
} from '../messages/messages.js';

// Ogni funzione e' pura: (state, ...args) => patch. Le mutation dello store
// fanno solo Object.assign(state, patch).
export const initialState = () => ({
  sessionId: 0, // cambia a ogni nuova chat/chiusura: scarta le callback vecchie
  conversationId: null,
  archivedId: null, // id della chat ripresa dall'archivio: resume prima di ogni invio
  turnsCompleted: 0,
  messages: [],
  nextId: 1,
  turn: null, // { userId, processId, answerId, content } del turno in corso
  turnStatus: 'idle', // idle | waiting | streaming
  notice: null, // { code, messageKey, retryable, tone }
  failedTurn: null, // { ids, content } se l'utente puo' riprovare
  movies: [],
  moviesPanelVisible: false,
});

export const resetChat = (state) => ({
  ...initialState(),
  sessionId: state.sessionId + 1,
});

// storia di una chat archiviata nella vista: il resume avviene al primo invio
export const loadArchived = (
  state,
  { chatId, messages, nextId, turnsCompleted },
) => ({
  conversationId: chatId,
  archivedId: chatId,
  messages,
  nextId,
  turnsCompleted,
  turn: null,
  turnStatus: 'idle',
  notice: null,
  failedTurn: null,
});

export const beginTurn = (state, content) => {
  const { messages, turn, nextId } = buildTurn(state.nextId, content);

  return {
    messages: [...state.messages, ...messages],
    turn,
    nextId,
    turnStatus: 'waiting',
    notice: null,
    failedTurn: null,
  };
};

const turnIds = (turn) => [turn.userId, turn.processId, turn.answerId];

export const failTurn = (state, failure) =>
  state.turn
    ? {
        messages: pruneEmptyTurnMessages(state.messages, state.turn),
        turn: null,
        turnStatus: 'idle',
        // il turno e' gia' nella cronologia del server (reply_not_saved)
        turnsCompleted: state.turnsCompleted + (failure.committed ? 1 : 0),
        notice: failure,
        failedTurn: failure.retryable
          ? { ids: turnIds(state.turn), content: state.turn.content }
          : null,
      }
    : {};

export const finishTurn = (state) => ({
  messages: pruneEmptyTurnMessages(state.messages, state.turn),
  turn: null,
  turnStatus: 'idle',
  turnsCompleted: state.turnsCompleted + 1,
});

// Stop: resta la risposta parziale, segnata come interrotta (vuota: sparisce).
// turnsCompleted lo aggiorna lo store con il valore del server.
export const interruptTurn = (state) =>
  state.turn
    ? {
        messages: pruneEmptyTurnMessages(
          updateMessage(state.messages, state.turn.answerId, markInterrupted),
          state.turn,
        ),
        turn: null,
        turnStatus: 'idle',
        notice: null,
        failedTurn: null,
      }
    : {};

// lo Stop e' arrivato a turno gia' finito: resta la risposta completa del server
export const restoreAnswer = (state, { answerId, text }) =>
  state.messages.some((message) => message.id === answerId)
    ? {
        messages: updateMessage(state.messages, answerId, (message) => ({
          ...message,
          text,
          interrupted: false,
        })),
      }
    : {
        messages: [
          ...state.messages,
          createMessage(answerId, 'assistant', text, { attributions: [] }),
        ],
      };

export const discardFailedTurn = (state) =>
  state.failedTurn
    ? {
        messages: removeMessages(state.messages, state.failedTurn.ids),
        failedTurn: null,
        notice: null,
      }
    : {};

export const forgetConversation = () => ({
  conversationId: null,
  turnsCompleted: 0,
});

export const toggleProcess = (state, messageId) => ({
  messages: updateMessage(state.messages, messageId, toggleOpen),
});

// ---- intenti prodotti da eventToIntent (valgono solo con un turno in corso)
const onEntry = (state, { entry }) => ({
  messages: updateMessage(
    updateMessage(state.messages, state.turn.processId, addEntry(entry)),
    state.turn.answerId,
    addAttributions(entry.attributions || []),
  ),
});

const onAnswerAppend = (state, { text }) => ({
  messages: updateMessage(
    state.messages,
    state.turn.answerId,
    appendText(text),
  ),
  turnStatus: 'streaming',
});

const onAnswerEnd = (state, { replace, language, blocked }) => ({
  messages: updateMessage(state.messages, state.turn.answerId, (message) => ({
    ...message,
    text: (replace === null ? message.text : replace).trim(),
    language,
    blocked,
  })),
});

// nessun film nel turno: lista e finestra restano come sono
const onLists = (state, { items }) =>
  items.length === 0
    ? {}
    : {
        movies: mergeMovies(state.movies, items),
        moviesPanelVisible: true,
      };

// Stop a turno gia' completato: le schede restano quelle che il server ha consegnato (stessa lista di `lists`)
export const restoreLists = (state, lists) =>
  onLists(state, { items: prepareItems(lists) });

const INTENTS = {
  'process-entry': onEntry,
  'answer-append': onAnswerAppend,
  'answer-end': onAnswerEnd,
  lists: onLists,
  'turn-done': (state) => finishTurn(state),
  'turn-error': (state, { failure }) => failTurn(state, failure),
};

export const applyIntent = (state, intent) =>
  state.turn && INTENTS[intent.type] ? INTENTS[intent.type](state, intent) : {};
