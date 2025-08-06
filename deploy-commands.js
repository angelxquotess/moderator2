const { SlashCommandBuilder, REST, Routes } = require('discord.js');
require('dotenv').config();

const commands = [
  new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Mette in timeout un utente')
    .addUserOption(option =>
      option.setName('utente').setDescription('Utente da mutare').setRequired(true))
    .addIntegerOption(option =>
      option.setName('minuti').setDescription('Durata del mute').setRequired(true))
    .addStringOption(option =>
      option.setName('motivo').setDescription('Motivo del mute').setRequired(false)),
  new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('Rimuove il timeout da un utente')
    .addUserOption(option =>
      option.setName('utente').setDescription('Utente da smutare').setRequired(true))
]
  .map(command => command.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

rest.put(
  Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
  { body: commands }
).then(() => console.log('✅ Comandi registrati con successo.'));
