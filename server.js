const express = require('express');
const { Client, GatewayIntentBits, ChannelType } = require('discord.js');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors()); 

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const TOKEN = process.env.DISCORD_TOKEN;
const GUILD_ID = process.env.GUILD_ID;

const ticketReplies = {};

client.once('ready', () => {
    console.log(`✅ Bot Online: ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    if (message.channel.name && message.channel.name.startsWith('ticket-')) {
        const ticketId = message.channel.name.split('-')[1];
        if (!ticketReplies[ticketId]) ticketReplies[ticketId] = [];
        
        ticketReplies[ticketId].push({
            author: message.author.username,
            content: message.content,
            timestamp: new Date().toLocaleTimeString()
        });
    }
});

app.post('/api/general-support', async (req, res) => {
    const { username, question, ticketId } = req.body;

    try {
        const guild = await client.guilds.fetch(GUILD_ID);
        const channelName = `ticket-${ticketId}`.toLowerCase(); 

        const channel = await guild.channels.create({
            name: channelName,
            type: ChannelType.GuildText,
        });

        let messageContent = `**New General Support Ticket**\n`;
        messageContent += `**User:** ${username}\n`;
        messageContent += `**Ticket ID:** ${ticketId}\n\n`;
        messageContent += `**Question:** ${question}\n\n`;
        messageContent += `*(Staff, reply here to answer on the website)*`;

        await channel.send(messageContent);

        res.status(200).json({ success: true, message: 'Ticket created on Discord!' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: 'Failed to create ticket' });
    }
});

app.get('/api/get-replies/:ticketId', (req, res) => {
    const ticketId = req.params.ticketId.toLowerCase();
    const replies = ticketReplies[ticketId] || [];
    res.status(200).json({ replies });
});

app.get('/', (req, res) => res.send('CrimsonSMP Bot is running 24/7!'));

const PORT = process.env.PORT || 3000;
client.login(TOKEN).then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
