const { Client, GatewayIntentBits, Partials, PermissionsBitField, Collection, SlashCommandBuilder } = require('discord.js');
const fs = require('fs');
require('dotenv').config();

let badWords = [];
let excludedUsers = [];

try {
  badWords = JSON.parse(fs.readFileSync('./parolebannate.json'));
} catch (err) {
  console.error('❌ Errore nel file parolebannate.json:', err);
}

try {
  excludedUsers = JSON.parse(fs.readFileSync('./utenti_esclusi.json'));
} catch (err) {
  console.error('❌ Errore nel file utenti_esclusi.json:', err);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel],
});

const LOG_CHANNEL_ID = '1402428258229686302'; // Cambia con ID canale log
const messageCache = new Map();

function hasRepeatedLetters(text) {
  return /(.)\1{9,}/i.test(text);
}

function isAllCaps(text) {
  const letters = text.replace(/[^A-Za-z]/g, '');
  return letters.length >= 5 && letters === letters.toUpperCase();
}

client.once('ready', () => {
  console.log(`✅ Bot online come ${client.user.tag}`);
});

async function sendDMandLog(user, dmText, message, reason) {
  try {
    await user.send(dmText).catch(() => {});
  } catch {}

  try {
    const logChannel = await client.channels.fetch(LOG_CHANNEL_ID);
    if (!logChannel || !logChannel.isTextBased()) return;

    await logChannel.send(
      `🗑️ **Messaggio eliminato**\n` +
      `👤 Utente: <@${message.author.id}>\n` +
      `📄 Messaggio: "${message.content}"\n` +
      `❗ Motivo: ${reason}\n` +
      `📅 Canale: <#${message.channel.id}>\n\n`
    );
  } catch (error) {
    console.error('Errore nel log:', error);
  }
}

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  const authorId = message.author.id;

  if (excludedUsers.includes(authorId)) return;

  const content = message.content;
  const lowerContent = content.toLowerCase();

  const isCaps = isAllCaps(content);
  const containsBadWord = badWords.some(word => lowerContent.includes(word));
  const repeatedLetters = hasRepeatedLetters(content);
  const containsItalicAsterisk = /\*[^*]+\*/.test(content);
  const containsItalicUnderscore = /_[^_]+_/.test(content);

  let isSpam = false;
  const now = Date.now();
  if (messageCache.has(authorId)) {
    const last = messageCache.get(authorId);
    if (last.content === content && (now - last.timestamp < 10000)) {
      isSpam = true;
    }
  }
  messageCache.set(authorId, { content, timestamp: now });

  if (isCaps || containsBadWord || repeatedLetters || containsItalicAsterisk || containsItalicUnderscore || isSpam) {
    try {
      await message.delete();

      let reason = '';
      if (isCaps) reason = 'Scrittura in tutto MAIUSCOLO';
      else if (containsBadWord) reason = 'Uso di parole vietate';
      else if (repeatedLetters) reason = 'Lettere ripetute eccessivamente';
      else if (containsItalicAsterisk || containsItalicUnderscore) reason = 'Uso di frasi in corsivo';
      else if (isSpam) reason = 'Spam';

      const dmText = `⚠️ Il tuo messaggio è stato rimosso per: **${reason}**.\n\n🔴 Messaggio:\n\`${message.content}\``;
      await sendDMandLog(message.author, dmText, message, reason);
    } catch (err) {
      console.error('❌ Errore durante moderazione:', err);
    }
  }
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'mute') {
    const target = interaction.options.getMember('utente');
    const minuti = interaction.options.getInteger('minuti');
    const motivo = interaction.options.getString('motivo') || 'Nessun motivo fornito';

    if (!interaction.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
      return interaction.reply({ content: '❌ Non hai i permessi.', ephemeral: true });
    }
    if (!target.moderatable) {
      return interaction.reply({ content: '❌ Non posso mutare questo utente.', ephemeral: true });
    }

    try {
      await target.timeout(minuti * 60 * 1000, motivo);
      await interaction.reply(`🔇 <@${target.user.id}> mutato per ${minuti} minuti. Motivo: ${motivo}`);
    } catch (err) {
      console.error(err);
      await interaction.reply({ content: '❌ Errore nel mute.', ephemeral: true });
    }
  }

  if (interaction.commandName === 'unmute') {
    const target = interaction.options.getMember('utente');

    if (!interaction.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
      return interaction.reply({ content: '❌ Non hai i permessi.', ephemeral: true });
    }
    if (!target.moderatable) {
      return interaction.reply({ content: '❌ Non posso smutare questo utente.', ephemeral: true });
    }

    try {
      await target.timeout(null);
      await interaction.reply(`🔊 <@${target.user.id}> smutato con successo.`);
    } catch (err) {
      console.error(err);
      await interaction.reply({ content: '❌ Errore nel unmute.', ephemeral: true });
    }
  }
});

client.login(process.env.TOKEN);