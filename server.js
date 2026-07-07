const express = require('express');
const { Client, GatewayIntentBits, ChannelType } = require('discord.js');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors()); // Tumhari website se data aane dega

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// Yahan IDs aur Token hum Render ke environment variables se lenge
const TOKEN = process.env.DISCORD_TOKEN;
const GUILD_ID = process.env.GUILD_ID;

// Website par wapas bhejne ke liye temporary memory
const ticketReplies = {};

client.once('ready', () => {
    console.log(`✅ Bot Online: ${client.user.tag}`);
});

// Jab staff Discord mein ticket channel mein message karega
client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    if (message.channel.name && message.channel.name.startsWith('ticket-')) {
        const ticketId = message.channel.name.split('-')[1];
        if (!ticketReplies[ticketId]) ticketReplies[ticketId] = [];
        
        // Reply ko save karo
        ticketReplies[ticketId].push({
            author: message.author.username,
            content: message.content,
            timestamp: new Date().toLocaleTimeString()
        });
    }
});

// API 1: Website se question aayega yahan (Ticket Create)
app.post('/api/general-support', async (req, res) => {
    const { username, question, ticketId } = req.body;

    try {
        const guild = await client.guilds.fetch(GUILD_ID);
        const channelName = `ticket-${ticketId}`.toLowerCase(); // Discord channel names small letters mein hote hain

        // Naya channel banao (Tum baad mein iski permissions Discord se set kar lena)
        const channel = await guild.channels.create({
            name: channelName,
            type: ChannelType.GuildText,
        });

        // Question ko us channel mein bhejo
        let messageContent = `**New General Support Ticket**\n`;
        messageContent += `**User:** ${username}\n`;
        messageContent += `**Ticket ID:** ${ticketId}\n\n`;
        messageContent += `**Question:** ${question}\n\n`;
        messageContent += `*(Staff, reply here to answer on the website. To close ticket, just type anything or delete channel)*`;

        await channel.send(messageContent);

        res.status(200).json({ success: true, message: 'Ticket created on Discord!' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: 'Failed to create ticket' });
    }
});

// API 2: Website check karega ki staff ne reply diya ya nahi
app.get('/api/get-replies/:ticketId', (req, res) => {
    const ticketId = req.params.ticketId.toLowerCase();
    const replies = ticketReplies[ticketId] || [];
    res.status(200).json({ replies });
});

// API 3: Website se ticket close karne ki request (Channel Delete)
app.post('/api/close-ticket', async (req, res) => {
    const { ticketId } = req.body;
    try {
        const guild = await client.guilds.fetch(GUILD_ID);
        const channelName = `ticket-${ticketId}`.toLowerCase();
        const channels = await guild.channels.fetch();
        const channel = channels.find(c => c.name === channelName);
        
        if (channel) {
            await channel.delete(); // Discord channel delete kar do
            console.log(`Channel ${channelName} deleted successfully.`);
        }
        
        delete ticketReplies[ticketId]; // Memory clear karo
        
        res.status(200).json({ success: true, message: 'Ticket closed successfully.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: 'Failed to close ticket' });
    }
});

// Render ko pata chale ki bot chal raha hai
app.get('/', (req, res) => res.send('CrimsonSMP Bot is running 24/7!'));

const PORT = process.env.PORT || 3000;
client.login(TOKEN).then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
