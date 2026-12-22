const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode-terminal');

const OWNER_NUMBERS = new Set([
  '201508460644',
  '137770253168709',
  '137770253168709@lid'
]);

const mutedUsers = new Set();
const warnings = new Map();
const strikes = new Map();
const activeTimers = new Map();
const remindersByChat = new Map();

const AFK_DELAY_MS = 15 * 60 * 1000;
const AFK_MESSAGE = '\u0623\u0646\u0627 \u0628\u0648\u062a\u060c \u0648\u064a\u0627\u0633\u064a\u0646 \u0627\u0644\u0645\u0644\u0643 \u0645\u0634 \u0645\u0648\u062c\u0648\u062f \u062f\u0644\u0648\u0642\u062a\u064a.';
const afkTimers = new Map();
const afkNotified = new Set();
let afkEnabled = true;

const MUTE_EXTRA_CHANCE = 0.35;
const MUTE_EXTRA_LINE = '\u062e\u062f \u0641\u064a \u0637\u064a\u0632\u0643';
const MUTE_REPLY = '\ud83d\udd07 \u062a\u0645 \u0643\u062a\u0645 \u0647\u0630\u0627 \u0627\u0644\u0645\u0633\u062a\u062e\u062f\u0645.';
const UNMUTE_REPLY = '\u2705 \u062a\u0645 \u0641\u0643 \u0627\u0644\u0643\u062a\u0645.';

const MENU_CMD = '\u0645\u064a\u0646\u0648';
const SHKHR_CMD = '\u0634\u062e\u0631';
const PROMOTE_CMD = '\u0628\u0631\u0645\u0648\u062a';
const MUTE_CMD = '\u0645\u064a\u0648\u062a';
const UNMUTE_CMD = '\u0641\u0643 \u0645\u064a\u0648\u062a';
const REMIND_CMD = '\u062a\u0630\u0643\u064a\u0631';
const RAND_REMIND_CMD = '\u0631\u064a\u0646\u062f\u0631 \u0639\u0634';
const REMINDERS_CMD = '\u062a\u0630\u0643\u064a\u0631\u0627\u062a\u064a';
const CANCEL_REMIND_CMD = '\u0627\u0644\u063a\u0627\u0621 \u062a\u0630\u0643\u064a\u0631';

const RANDOM_REMINDERS = [
  '\u0627\u0634\u0631\u0628 \u0645\u064a\u0629 \u0648\u062e\u062f \u0646\u0641\u0633.',
  '\u0642\u0648\u0645 \u0641\u0631\u0651\u0642 \u0639\u064a\u0646\u0643 \u0634\u0648\u064a\u0629.',
  '\u0631\u064a\u0646\u062f\u0631 \u0639\u0634\u0648\u0627\u0626\u064a: \u0644\u0648 \u0648\u0631\u0627\u0643 \u062d\u0627\u062c\u0629 \u0627\u0628\u062f\u0623 \u0627\u0644\u0622\u0646.'
];

const JOKES = [
  '\u0645\u0631\u0629 \u0648\u0627\u062d\u062f \u062f\u062e\u0644 \u0645\u062d\u0644 \u0642\u0627\u0644\u0647 \u0639\u0646\u062f\u0643 \u0633\u0643\u0631\u061f \u0642\u0627\u0644\u0647 \u0623\u0647\u060c \u0642\u0627\u0644\u0647 \u0627\u0644\u0644\u0647 \u064a\u0634\u0641\u064a\u0643.',
  '\u0645\u062f\u0631\u0633 \u0633\u0623\u0644 \u0637\u0627\u0644\u0628: \u0644\u0648 \u0645\u0639\u0627\u0643 5 \u062a\u0641\u0627\u062d\u0627\u062a \u0648\u0623\u062e\u062f\u062a \u0645\u0646\u0643 2 \u064a\u0628\u0642\u0649 \u0645\u0639\u0627\u0643 \u0643\u0627\u0645\u061f \u0642\u0627\u0644\u0647: 5.',
  '\u0648\u0627\u062d\u062f \u0643\u0633\u0648\u0644 \u062c\u062f\u0627\u064b \u0627\u0634\u062a\u0631\u0649 \u0633\u0627\u0639\u0629 \u0648\u0642\u0651\u0641\u0647\u0627 \u0639\u0634\u0627\u0646 \u064a\u0631\u062a\u0627\u062d.'
];

const ROASTS = [
  '\u064a\u0627 \u0628\u0636\u0627\u0646',
  '\u064a\u0627 \u062e\u0648\u0644',
  '\u064a\u0627 \u0627\u0628\u0646 \u0627\u0644\u0645\u062a\u0646\u0627\u0643\u0629'
];

const SHKHR_REPLIES = [
  '\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e \ud83d\ude24',
  '\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e\u062e \ud83d\ude24\ud83d\udca8'
];

const QUESTIONS = [
  { q: '\u0639\u0627\u0635\u0645\u0629 \u0645\u0635\u0631 \u0625\u064a\u0647\u061f', sec: 15 },
  { q: '\u0643\u0627\u0645 \u0646\u0627\u062a\u062c 12 \u00d7 8\u061f', sec: 20 },
  { q: '\u0623\u0633\u0631\u0639 \u0643\u0648\u0643\u0628 \u0641\u064a \u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629 \u0627\u0644\u0634\u0645\u0633\u064a\u0629\u061f', sec: 25 }
];

const MENU_TEXT = [
  '\ud83d\udd07 !mute / ' + MUTE_CMD + ' / !unmute / ' + UNMUTE_CMD + ' - \u0643\u062a\u0645 / \u0641\u0643 \u0643\u062a\u0645',
  '\u26a0\ufe0f !warn - \u062a\u062d\u0630\u064a\u0631 (\u0637\u0631\u062f \u0639\u0646\u062f 3)',
  '\ud83d\udc51 !promote / ' + PROMOTE_CMD + ' - \u062a\u0631\u0642\u064a\u0629 \u0623\u062f\u0645\u0646',
  '\ud83e\udde0 !ask - \u0633\u0624\u0627\u0644 \u0628\u0645\u0624\u0642\u062a (\u0625\u0646\u0630\u0627\u0631 \u0645\u0646 5)',
  '\ud83c\udfb2 ' + RAND_REMIND_CMD + ' / !randremind [\u0646\u0635] - \u0631\u064a\u0646\u062f\u0631 \u0639\u0634\u0648\u0627\u0626\u064a',
  '\u23f0 !remind <10s|5m|1h> <\u0646\u0635> / ' + REMIND_CMD + ' - \u062a\u0630\u0643\u064a\u0631',
  '\ud83d\udccb !reminders / ' + REMINDERS_CMD + ' - \u0639\u0631\u0636 \u0627\u0644\u062a\u0630\u0643\u064a\u0631\u0627\u062a',
  '\u274c !cancelremind / ' + CANCEL_REMIND_CMD + ' - \u0625\u0644\u063a\u0627\u0621 \u0622\u062e\u0631 \u062a\u0630\u0643\u064a\u0631',
  '\ud83d\ude02 !joke - \u0646\u0643\u062a\u0629',
  '\ud83e\udd2c !roast - \u0634\u062a\u0645 \u0639\u0634\u0648\u0627\u0626\u064a',
  '\ud83d\ude24 ' + SHKHR_CMD + ' / !shkhr - \u0634\u062e\u0631 (\u0623\u0646\u062a / \u0623\u062f\u0645\u0646)',
  '\u23f3 !afk on|off|status - \u0627\u0644\u0631\u062f \u0627\u0644\u062a\u0644\u0642\u0627\u0626\u064a 15\u062f',
  '\ud83d\udcdc ' + MENU_CMD + ' - \u0627\u0644\u0642\u0627\u0626\u0645\u0629',
  '\ud83d\udce1 !ping / !net - \u0641\u062d\u0635 \u0627\u0644\u0627\u062a\u0635\u0627\u0644',
  '\ud83e\udd16 !ai <prompt> - \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064a'
].join('\n');

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

function extractText(msg) {
  const m = msg.message || {};
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ''
  ).trim();
}

function normalizeIdSet(id) {
  const s = String(id || '');
  const user = s.split('@')[0].split(':')[0];
  return [s, user ? `${user}@s.whatsapp.net` : null, user ? `${user}@lid` : null].filter(Boolean);
}

function isMuted(id) {
  return normalizeIdSet(id).some((k) => mutedUsers.has(k));
}

function addMute(id) {
  for (const k of normalizeIdSet(id)) mutedUsers.add(k);
}

function removeMute(id) {
  for (const k of normalizeIdSet(id)) mutedUsers.delete(k);
}

function parseDurationMs(raw) {
  const m = String(raw || '').trim().toLowerCase().match(/^(\d+)\s*(s|sec|m|min|h|hr)$/);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const unit = m[2];
  if (unit === 's' || unit === 'sec') return val * 1000;
  if (unit === 'm' || unit === 'min') return val * 60 * 1000;
  if (unit === 'h' || unit === 'hr') return val * 60 * 60 * 1000;
  return null;
}

function resolveTargetJid(msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0];
  }
  if (ctx?.participant) return ctx.participant;
  return null;
}

async function isOwnerOrAdmin(sock, msg, jid, senderId) {
  if (msg.key.fromMe) return true;
  const raw = String(senderId || '');
  const num = raw.split('@')[0].split(':')[0];
  if (OWNER_NUMBERS.has(raw) || OWNER_NUMBERS.has(num)) return true;
  if (!jid.endsWith('@g.us')) return false;

  try {
    const meta = await sock.groupMetadata(jid);
    const p = (meta.participants || []).find((x) => {
      const pNum = String(x.id || '').split('@')[0].split(':')[0];
      const lNum = String(x.lid || '').split('@')[0].split(':')[0];
      return x.id === raw || x.lid === raw || pNum === num || (lNum && lNum === num);
    });
    return Boolean(p && (p.admin === 'admin' || p.admin === 'superadmin'));
  } catch (_) {
    return false;
  }
}

async function askAI(prompt) {
  const url = 'https://text.pollinations.ai/' + encodeURIComponent(prompt);
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const text = (await res.text()).trim();
  return text.slice(0, 1500) || '\u0645\u0641\u064a\u0634 \u0631\u062f.';
}

function scheduleReminder(sock, chatKey, senderId, delayMs, text, isGroup) {
  const id = Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  const dueAt = Date.now() + delayMs;
  const timeoutId = setTimeout(async () => {
    const arr = remindersByChat.get(chatKey) || [];
    const filtered = arr.filter((x) => x.id !== id);
    if (filtered.length > 0) remindersByChat.set(chatKey, filtered);
    else remindersByChat.delete(chatKey);

    try {
      if (isGroup && senderId) {
        const num = String(senderId).split('@')[0].split(':')[0];
        await sock.sendMessage(chatKey, {
          text: '\u23f0 @' + num + ' - \u062a\u0630\u0643\u064a\u0631: ' + text,
          mentions: [senderId]
        });
      } else {
        await sock.sendMessage(chatKey, { text: '\u23f0 \u062a\u0630\u0643\u064a\u0631: ' + text });
      }
    } catch (_) {}
  }, delayMs);

  const list = remindersByChat.get(chatKey) || [];
  list.push({ id, text, dueAt, timeoutId });
  remindersByChat.set(chatKey, list);
}

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth_baileys');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log('Scan QR:');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') console.log('Bot is ready (Baileys).');
    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      console.log('Connection closed:', statusCode, 'Reconnect:', shouldReconnect);
      if (shouldReconnect) startBot();
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages) {
      try {
        if (!msg.message) continue;
        const chatKey = msg.key.remoteJid;
        if (!chatKey || chatKey === 'status@broadcast') continue;

        const isGroup = chatKey.endsWith('@g.us');
        const senderId = msg.key.fromMe
          ? sock.user?.id || 'me'
          : msg.key.participant || chatKey;
        const body = extractText(msg);

        const reply = (text, extra = {}) =>
          sock.sendMessage(chatKey, { text, ...extra }, { quoted: msg });

        if (msg.key.fromMe && !isGroup && body !== AFK_MESSAGE) {
          if (afkTimers.has(chatKey)) {
            clearTimeout(afkTimers.get(chatKey));
            afkTimers.delete(chatKey);
          }
          afkNotified.delete(chatKey);
        }

        if (afkEnabled && !isGroup && !msg.key.fromMe) {
          if (!afkTimers.has(chatKey) && !afkNotified.has(chatKey)) {
            const timeoutId = setTimeout(async () => {
              afkTimers.delete(chatKey);
              afkNotified.add(chatKey);
              try { await sock.sendMessage(chatKey, { text: AFK_MESSAGE }); } catch (_) {}
            }, AFK_DELAY_MS);
            afkTimers.set(chatKey, timeoutId);
          }
        }

        if (body.startsWith('!afk')) {
          const arg = body.slice(4).trim().toLowerCase();
          if (arg === 'off') {
            afkEnabled = false;
            for (const id of afkTimers.values()) clearTimeout(id);
            afkTimers.clear();
            return void await reply('\u23f3 AFK \u0645\u0642\u0641\u0648\u0644.');
          }
          if (arg === 'on') {
            afkEnabled = true;
            return void await reply('\u23f3 AFK \u0634\u063a\u0627\u0644 (15 \u062f\u0642\u064a\u0642\u0629).');
          }
          return void await reply('\u23f3 AFK: ' + (afkEnabled ? 'on' : 'off'));
        }

        if (body === '!reminders' || body === REMINDERS_CMD) {
          const list = remindersByChat.get(chatKey) || [];
          if (list.length === 0) return void await reply('\ud83d\udccb \u0645\u0641\u064a\u0634 \u062a\u0630\u0643\u064a\u0631\u0627\u062a \u0634\u063a\u0627\u0644\u0629.');
          const lines = list.map((r, i) => {
            const remSec = Math.max(Math.ceil((r.dueAt - Date.now()) / 1000), 0);
            return (i + 1) + '. ' + r.text + ' (' + remSec + 's)';
          });
          return void await reply('\ud83d\udccb \u0627\u0644\u062a\u0630\u0643\u064a\u0631\u0627\u062a:\n' + lines.join('\n'));
        }

        if (body === '!cancelremind' || body === CANCEL_REMIND_CMD) {
          const list = remindersByChat.get(chatKey) || [];
          if (list.length === 0) return void await reply('\u26a0\ufe0f \u0645\u0641\u064a\u0634 \u062a\u0630\u0643\u064a\u0631 \u0644\u0625\u0644\u063a\u0627\u0626\u0647.');
          const last = list.pop();
          clearTimeout(last.timeoutId);
          if (list.length === 0) remindersByChat.delete(chatKey);
          return void await reply('\u274c \u062a\u0645 \u0625\u0644\u063a\u0627\u0621: ' + last.text);
        }

        if (body.startsWith('!randremind') || body.startsWith(RAND_REMIND_CMD)) {
          const customText = body.startsWith('!randremind')
            ? body.slice(11).trim()
            : body.slice(RAND_REMIND_CMD.length).trim();
          const text = customText || pickRandom(RANDOM_REMINDERS);
          const delaySec = Math.floor(Math.random() * 291) + 10;
          scheduleReminder(sock, chatKey, senderId, delaySec * 1000, text, isGroup);
          return void await reply('\ud83c\udfb2 \u062a\u0645 \u0636\u0628\u0637 \u0631\u064a\u0646\u062f\u0631 \u0639\u0634\u0648\u0627\u0626\u064a \u0628\u0639\u062f ' + delaySec + 's: ' + text);
        }

        if (body.startsWith('!remind ') || body.startsWith(REMIND_CMD + ' ')) {
          const rawRest = body.startsWith('!remind ') ? body.slice(8).trim() : body.slice(REMIND_CMD.length).trim();
          const firstSpace = rawRest.indexOf(' ');
          if (firstSpace === -1) {
            return void await reply('\u26a0\ufe0f \u0627\u0644\u0635\u064a\u063a\u0629: !remind 10m \u0646\u0635 \u0627\u0644\u062a\u0630\u0643\u064a\u0631');
          }
          const durPart = rawRest.slice(0, firstSpace).trim();
          const text = rawRest.slice(firstSpace + 1).trim();
          const delayMs = parseDurationMs(durPart);
          if (!delayMs || !text) {
            return void await reply('\u26a0\ufe0f \u0627\u0644\u0648\u0642\u062a \u063a\u0644\u0637. \u0645\u062b\u0627\u0644: !remind 30s \u0627\u062e\u062a\u0628\u0627\u0631');
          }
          scheduleReminder(sock, chatKey, senderId, delayMs, text, isGroup);
          return void await reply('\u2705 \u062a\u0645 \u0636\u0628\u0637 \u0627\u0644\u062a\u0630\u0643\u064a\u0631 (' + durPart + '): ' + text);
        }

        if (body === MENU_CMD || body === '!menu') return void await reply(MENU_TEXT);
        if (body === '!ping' || body === '!net') {
          const start = Date.now();
          await sock.sendPresenceUpdate('available', chatKey);
          return void await reply('\ud83d\udce1 Ping: ' + Math.max(Date.now() - start, 1) + 'ms');
        }
        if (body === '!joke') return void await reply('\ud83d\ude02 ' + pickRandom(JOKES));
        if (body === '!roast' || body.startsWith('!roast ')) {
          const target = resolveTargetJid(msg);
          const line = '\ud83e\udd2c ' + pickRandom(ROASTS);
          if (target && isGroup) {
            const num = String(target).split('@')[0].split(':')[0];
            await sock.sendMessage(chatKey, { text: '@' + num + ' ' + line, mentions: [target] });
          } else {
            await reply(line);
          }
          return;
        }
        if (body.startsWith('!ai ')) {
          const prompt = body.slice(4).trim();
          if (!prompt) return void await reply('\ud83e\udd16 \u0627\u0643\u062a\u0628 \u0633\u0624\u0627\u0644\u0643 \u0628\u0639\u062f !ai');
          try {
            const ans = await askAI(prompt);
            return void await reply('\ud83e\udd16 ' + ans);
          } catch (_) {
            return void await reply('\u26a0\ufe0f \u062d\u0635\u0644 \u062e\u0637\u0623 \u0641\u064a \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064a.');
          }
        }

        if (!isGroup) continue;

        if (!msg.key.fromMe && isMuted(senderId)) {
          try { await sock.sendMessage(chatKey, { delete: msg.key }); } catch (_) {}
          continue;
        }

        if (activeTimers.has(chatKey)) {
          const t = activeTimers.get(chatKey);
          const sameUser = normalizeIdSet(senderId).some((k) => normalizeIdSet(t.targetId).includes(k));
          if (sameUser && !body.startsWith('!ask')) {
            clearTimeout(t.timeoutId);
            activeTimers.delete(chatKey);
            await reply('\u2705 \u062a\u0645 \u062a\u0633\u062c\u064a\u0644 \u0625\u062c\u0627\u0628\u062a\u0643.');
          }
        }

        if (body === SHKHR_CMD || body === '!shkhr') {
          if (!(await isOwnerOrAdmin(sock, msg, chatKey, senderId))) {
            return void await reply('\u26a0\ufe0f \u0627\u0644\u0623\u0645\u0631 \u062f\u0647 \u0644\u0644\u0623\u062f\u0645\u0646 \u0648\u0644\u064a\u0627\u0633\u064a\u0646 \u0628\u0633.');
          }
          return void await reply(pickRandom(SHKHR_REPLIES));
        }

        if (body.startsWith('!promote') || body.startsWith(PROMOTE_CMD)) {
          if (!(await isOwnerOrAdmin(sock, msg, chatKey, senderId))) {
            return void await reply('\u26a0\ufe0f \u0627\u0644\u0623\u0645\u0631 \u062f\u0647 \u0644\u0644\u0623\u062f\u0645\u0646 \u0648\u0644\u064a\u0627\u0633\u064a\u0646 \u0628\u0633.');
          }
          const targetId = resolveTargetJid(msg);
          if (!targetId) return void await reply('\u26a0\ufe0f \u0645\u0646\u0634\u0646 \u0627\u0644\u0634\u062e\u0635 \u0623\u0648 \u0631\u062f \u0639\u0644\u0649 \u0631\u0633\u0627\u0644\u062a\u0647 \u0645\u0639 !promote \u0623\u0648 \u0628\u0631\u0645\u0648\u062a');
          try {
            await sock.groupParticipantsUpdate(chatKey, [targetId], 'promote');
            return void await reply('\ud83d\udc51 \u062a\u0645\u062a \u0627\u0644\u062a\u0631\u0642\u064a\u0629 \u0644\u0623\u062f\u0645\u0646.');
          } catch (_) {
            return void await reply('\u26a0\ufe0f \u0641\u0634\u0644\u062a \u0627\u0644\u062a\u0631\u0642\u064a\u0629 \u0641\u064a \u0647\u0630\u0627 \u0627\u0644\u062c\u0631\u0648\u0628.');
          }
        }

        if (body.startsWith('!unmute') || body.startsWith(UNMUTE_CMD)) {
          if (!(await isOwnerOrAdmin(sock, msg, chatKey, senderId))) {
            return void await reply('\u26a0\ufe0f \u0627\u0644\u0623\u0645\u0631 \u062f\u0647 \u0644\u0644\u0623\u062f\u0645\u0646 \u0648\u0644\u064a\u0627\u0633\u064a\u0646 \u0628\u0633.');
          }
          const targetId = resolveTargetJid(msg);
          if (!targetId) return void await reply('\u26a0\ufe0f \u0645\u0646\u0634\u0646 \u0627\u0644\u0634\u062e\u0635 \u0623\u0648 \u0631\u062f \u0639\u0644\u0649 \u0631\u0633\u0627\u0644\u062a\u0647 \u0645\u0639 !unmute');
          removeMute(targetId);
          return void await reply(UNMUTE_REPLY);
        }

        if (body.startsWith('!mute') || body.startsWith(MUTE_CMD)) {
          if (!(await isOwnerOrAdmin(sock, msg, chatKey, senderId))) {
            return void await reply('\u26a0\ufe0f \u0627\u0644\u0623\u0645\u0631 \u062f\u0647 \u0644\u0644\u0623\u062f\u0645\u0646 \u0648\u0644\u064a\u0627\u0633\u064a\u0646 \u0628\u0633.');
          }
          const targetId = resolveTargetJid(msg);
          if (!targetId) return void await reply('\u26a0\ufe0f \u0645\u0646\u0634\u0646 \u0627\u0644\u0634\u062e\u0635 \u0623\u0648 \u0631\u062f \u0639\u0644\u0649 \u0631\u0633\u0627\u0644\u062a\u0647 \u0645\u0639 !mute \u0623\u0648 \u0645\u064a\u0648\u062a');
          addMute(targetId);
          let line = MUTE_REPLY;
          if (Math.random() < MUTE_EXTRA_CHANCE) line += '\n' + MUTE_EXTRA_LINE;
          return void await reply(line);
        }

        if (body.startsWith('!warn')) {
          if (!(await isOwnerOrAdmin(sock, msg, chatKey, senderId))) {
            return void await reply('\u26a0\ufe0f \u0627\u0644\u0623\u0645\u0631 \u062f\u0647 \u0644\u0644\u0623\u062f\u0645\u0646 \u0648\u0644\u064a\u0627\u0633\u064a\u0646 \u0628\u0633.');
          }
          const targetId = resolveTargetJid(msg);
          if (!targetId) return void await reply('\u26a0\ufe0f \u0645\u0646\u0634\u0646 \u0627\u0644\u0634\u062e\u0635 \u0623\u0648 \u0631\u062f \u0639\u0644\u0649 \u0631\u0633\u0627\u0644\u062a\u0647 \u0645\u0639 !warn');
          const key = String(targetId).split('@')[0].split(':')[0];
          const nextCount = (warnings.get(key) || 0) + 1;
          warnings.set(key, nextCount);
          await reply('\u26a0\ufe0f \u062a\u062d\u0630\u064a\u0631 ' + nextCount + '/3');
          if (nextCount >= 3) {
            try {
              await sock.groupParticipantsUpdate(chatKey, [targetId], 'remove');
              warnings.delete(key);
              await sock.sendMessage(chatKey, { text: '\ud83d\udeab \u062a\u0645 \u0637\u0631\u062f \u0627\u0644\u0639\u0636\u0648 \u0628\u0639\u062f 3 \u062a\u062d\u0630\u064a\u0631\u0627\u062a.' });
            } catch (_) {
              await sock.sendMessage(chatKey, { text: '\u26a0\ufe0f \u0648\u0635\u0644 \u0644\u0640 3 \u062a\u062d\u0630\u064a\u0631\u0627\u062a\u060c \u0628\u0633 \u0641\u0634\u0644 \u0627\u0644\u0637\u0631\u062f.' });
            }
          }
          return;
        }

        if (body.startsWith('!ask')) {
          const targetId = resolveTargetJid(msg);
          if (!targetId) return void await reply('\u26a0\ufe0f \u0645\u0646\u0634\u0646 \u0627\u0644\u0634\u062e\u0635 \u0623\u0648 \u0631\u062f \u0639\u0644\u0649 \u0631\u0633\u0627\u0644\u062a\u0647 \u0645\u0639 !ask');
          const pickedQ = pickRandom(QUESTIONS);
          const num = String(targetId).split('@')[0].split(':')[0];
          if (activeTimers.has(chatKey)) clearTimeout(activeTimers.get(chatKey).timeoutId);

          await sock.sendMessage(chatKey, {
            text: '\ud83e\udde0 @' + num + ' (' + pickedQ.sec + 's): ' + pickedQ.q,
            mentions: [targetId]
          });

          const timeoutId = setTimeout(async () => {
            activeTimers.delete(chatKey);
            const nextStrike = (strikes.get(num) || 0) + 1;
            strikes.set(num, nextStrike);
            await sock.sendMessage(chatKey, {
              text: '\u23f0 @' + num + ' - \u0625\u0646\u0630\u0627\u0631 ' + nextStrike + '/5',
              mentions: [targetId]
            });
          }, pickedQ.sec * 1000);

          activeTimers.set(chatKey, { targetId, timeoutId });
        }
      } catch (err) {
        console.log('UPSERT ERR:', err);
      }
    }
  });
}

startBot();