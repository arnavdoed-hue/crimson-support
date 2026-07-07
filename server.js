const express = require('express');
const { Client, GatewayIntentBits, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, Events, AttachmentBuilder } = require('discord.js');
const cors = require('cors');

const app = express();
app.use(express.json({ limit: '10mb' })); // Image upload ke liye limit badhai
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

// Staff ke replies ko save karna
client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    if (message.channel.name && message.channel.name.includes('ticket-')) {
        const ticketId = message.channel.name.split('-').pop();
        if (!ticketReplies[ticketId]) ticketReplies[ticketId] = [];
        
        ticketReplies[ticketId].push({
            author: message.author.username,
            content: message.content,
            timestamp: new Date().toLocaleTimeString()
        });
    }
});

// Discord Button (Close Ticket) par click karne par channel delete karna
client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton()) return;
    if (interaction.customId === 'close_ticket_btn') {
        await interaction.reply({ content: 'Ticket band ki ja rahi hai...', ephemeral: true });
        try {
            await interaction.channel.delete();
        } catch (error) {
            console.error("Error deleting channel:", error);
        }
    }
});

// Function to create ticket with Close Button
async function createTicketChannel(prefix, ticketId, messageContent, imageBuffer = null) {
    const guild = await client.guilds.fetch(GUILD_ID);
    const channelName = `${prefix}-ticket-${ticketId}`.toLowerCase();

    const channel = await guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
    });

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('close_ticket_btn')
                .setLabel('🔒 Close Ticket')
                .setStyle(ButtonStyle.Danger)
        );

    if (imageBuffer) {
        const attachment = new AttachmentBuilder(imageBuffer, { name: 'evidence.png' });
        await channel.send({ content: messageContent, components: [row], files: [attachment] });
    } else {
        await channel.send({ content: messageContent, components: [row] });
    }
    return channel;
}

// API 1: General Support
app.post('/api/general-support', async (req, res) => {
    const { username, question, ticketId } = req.body;
    try {
        let msg = `**General Support Ticket**\n**User:** ${username}\n**Ticket ID:** ${ticketId}\n\n**Question:** ${question}\n\n*(Staff, reply here to answer on the website. Click button below to close)*`;
        await createTicketChannel('general', ticketId, msg);
        res.status(200).json({ success: true, message: 'Ticket created on Discord!' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: 'Failed to create ticket' });
    }
});

// API 2: Report Player
app.post('/api/create-report', async (req, res) => {
    const { reporterName, offenderName, reason, imageBase64, ticketId } = req.body;
    try {
        let msg = `**Player Report Ticket**\n**Reported By:** ${reporterName}\n**Offender:** ${offenderName}\n**Ticket ID:** ${ticketId}\n\n**Reason:** ${reason}\n\n*(Staff, review the evidence below and take action. Click button to close)*`;
        
        let imgBuffer = null;
        if (imageBase64) {
            imgBuffer = Buffer.from(imageBase64, 'base64');
        }
        
        await createTicketChannel('report', ticketId, msg, imgBuffer);
        res.status(200).json({ success: true, message: 'Report submitted successfully!' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: 'Failed to submit report' });
    }
});

// API 3: Appeal Ban
app.post('/api/create-appeal', async (req, res) => {
    const { bannedName, banReason, unbanReason, ticketId } = req.body;
    try {
        let msg = `**Ban Appeal Ticket**\n**User:** ${bannedName}\n**Ticket ID:** ${ticketId}\n\n**Ban Reason:** ${banReason}\n**Why should you be unbanned?** ${unbanReason}\n\n*(Staff, review and make a decision. Click button to close)*`;
        await createTicketChannel('appeal', ticketId, msg);
        res.status(200).json({ success: true, message: 'Appeal submitted successfully!' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: 'Failed to submit appeal' });
    }
});

// API 4: Get Replies (For General Support Chat)
app.get('/api/get-replies/:ticketId', (req, res) => {
    const ticketId = req.params.ticketId.toLowerCase();
    const replies = ticketReplies[ticketId] || [];
    res.status(200).json({ replies });
});

// API 5: Close Ticket from Website
app.post('/api/close-ticket', async (req, res) => {
    const { ticketId } = req.body;
    try {
        const guild = await client.guilds.fetch(GUILD_ID);
        const channels = await guild.channels.fetch();
        // Ticket ID se channel dhundo (prefix doesn't matter, ID se match karega)
        const channel = channels.find(c => c.name.endsWith(`ticket-${ticketId}`.toLowerCase()));
        
        if (channel) {
            await channel.delete();
            console.log(`Channel deleted for ticket ${ticketId}`);
        }
        
        delete ticketReplies[ticketId];
        res.status(200).json({ success: true, message: 'Ticket closed successfully.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: 'Failed to close ticket' });
    }
});

app.get('/', (req, res) => res.send('CrimsonSMP Bot is running 24/7!'));

const PORT = process.env.PORT || 3000;
client.login(TOKEN).then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
