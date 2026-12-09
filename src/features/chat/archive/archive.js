// Funzioni pure sull'archivio delle chat (contratto web_api/contracts/archive.md).
// Il titolo arriva gia' pronto dal server: qui si normalizza solo la forma.
import { formatTime } from '../messages/messages.js';

const isObject = (value) => typeof value === 'object' && value !== null;

const isText = (value) => typeof value === 'string' && value.trim() !== '';

// GET /archive/chats -> [{ id, title, turns, live }]
export const normalizeArchiveList = (raw) =>
  isObject(raw) && Array.isArray(raw.chats)
    ? raw.chats
        .filter((chat) => isObject(chat) && isText(chat.chat_id))
        .map((chat) => ({
          id: chat.chat_id,
          title: typeof chat.title === 'string' ? chat.title : '',
          turns: Number.isInteger(chat.turns) ? chat.turns : 0,
          live: chat.live === true,
        }))
    : [];

const timeOf = (iso) => {
  const date = new Date(iso);

  return formatTime(Number.isNaN(date.getTime()) ? new Date() : date);
};

// GET /archive/chats/{id} -> messaggi nella forma della chat (ids da startId)
export const archiveMessages = (detail, startId) => {
  const items =
    isObject(detail) && Array.isArray(detail.messages)
      ? detail.messages.filter(
          (item) =>
            isObject(item) &&
            (item.role === 'user' || item.role === 'assistant') &&
            isText(item.content),
        )
      : [];

  const messages = items.map((item, index) => ({
    id: startId + index,
    role: item.role,
    text: item.content,
    timestamp: timeOf(item.created_at),
    ...(item.role === 'assistant'
      ? { attributions: [], interrupted: item.interrupted === true }
      : {}),
  }));

  return { messages, nextId: startId + messages.length };
};
