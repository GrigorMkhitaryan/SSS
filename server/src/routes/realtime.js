import express from 'express';
import { pool } from '../config/database.js';

const router = express.Router();

const clients = new Map();
let clientIdCounter = 0;

router.get('/subscribe/:channel', (req, res) => {
  const { channel } = req.params;
  const clientId = clientIdCounter++;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');

  res.write(`data: ${JSON.stringify({ type: 'connected', channel })}\n\n`);

  if (!clients.has(channel)) {
    clients.set(channel, new Map());
  }
  clients.get(channel).set(clientId, res);

  req.on('close', () => {
    const channelClients = clients.get(channel);
    if (channelClients) {
      channelClients.delete(clientId);
      if (channelClients.size === 0) {
        clients.delete(channel);
      }
    }
  });
});

function broadcastChange(channel, eventType, payload) {
  const channelClients = clients.get(channel);
  if (!channelClients) return;

  const message = JSON.stringify({
    type: eventType,
    payload,
    timestamp: new Date().toISOString(),
  });

  channelClients.forEach((client) => {
    try {
      client.write(`data: ${message}\n\n`);
    } catch (error) {
      console.error('Error sending SSE message:', error);
    }
  });
}

async function setupDatabaseListeners() {
  const channelMappings = {
    'public:employees': 'employees',
    'public:workstations': 'workstations',
    'public:move_requests': 'move_requests',
    'public:floor_maps': 'floor_maps',
    'public:buildings': 'buildings',
    'public:floors': 'floors',
  };

  try {
    const client = await pool.connect();

    client.on('notification', (msg) => {
      const appChannel = channelMappings[msg.channel];
      if (appChannel) {
        try {
          const payload = JSON.parse(msg.payload);
          broadcastChange(appChannel, payload.type, payload.data);
        } catch (error) {
          console.error('Error parsing notification:', error);
        }
      }
    });

    client.on('error', (err) => {
      console.error('Database notification client error:', err);
    });

    for (const pgChannel of Object.keys(channelMappings)) {
      await client.query(`LISTEN "${pgChannel}"`);
      console.log(`📡 Listening on channel: ${pgChannel}`);
    }

    console.log('✅ Database listeners setup complete');
  } catch (error) {
    console.error('❌ Failed to setup database listeners:', error);
  }
}

export { broadcastChange, setupDatabaseListeners };
export default router;
