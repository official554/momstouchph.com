import declaration from './extension.json' with { type: 'json' };
import http from 'node:http';
import { CanvasError, createCanvas, joinSession } from '@github/copilot-sdk/extension';
import { previewHtml } from './preview.mjs';

const liveServers = new Map();
const previewState = new Map();

const actionHandlers = {
  reset_preview: async ({ instanceId }) => {
    previewState.set(instanceId, { step: 'email', email: '', otp: '' });
    const live = liveServers.get(instanceId);
    if (live) {
      return { reloaded: live.url };
    }
    return { reloaded: true };
  },
};

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', chunk => {
      body += chunk;
      if (body.length > 16_384) {
        request.destroy();
        reject(new Error('Request body too large'));
      }
    });
    request.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

async function joinSessionInstance() {
  await joinSession({
    canvases: declaration.canvases.map(canvas => createCanvas({
      ...canvas,
      actions: canvas.actions?.map(action => ({
        ...action,
        handler: actionHandlers[action.name],
      })),
      open: async ({ instanceId }) => {
        const existing = liveServers.get(instanceId);
        if (existing) {
          existing.server.close();
          liveServers.delete(instanceId);
        }
        if (!previewState.has(instanceId)) {
          previewState.set(instanceId, { step: 'email', email: '', otp: '' });
        }
        const state = previewState.get(instanceId);

        const server = http.createServer(async (request, response) => {
          response.setHeader('Cache-Control', 'no-store');
          const url = new URL(request.url || '/', 'http://127.0.0.1');

          if (url.pathname === '/' && request.method === 'GET') {
            response.setHeader('Content-Type', 'text/html; charset=utf-8');
            response.end(previewHtml(state));
            return;
          }

          if (url.pathname === '/api/send' && request.method === 'POST') {
            try {
              const body = await readJson(request);
              const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
              if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
                throw new Error('Enter a valid email address.');
              }
              state.step = 'otp';
              state.email = email;
              state.otp = '';
              response.setHeader('Content-Type', 'application/json');
              response.end(JSON.stringify({ ok: true, email }));
            } catch (error) {
              response.statusCode = 400;
              response.setHeader('Content-Type', 'application/json');
              response.end(JSON.stringify({ ok: false, message: error.message }));
            }
            return;
          }

          if (url.pathname === '/api/back' && request.method === 'POST') {
            state.step = 'email';
            state.otp = '';
            response.setHeader('Content-Type', 'application/json');
            response.end(JSON.stringify({ ok: true }));
            return;
          }

          if (url.pathname === '/api/verify' && request.method === 'POST') {
            try {
              const body = await readJson(request);
              const otp = typeof body.otp === 'string' ? body.otp.replace(/\D/g, '').slice(0, 6) : '';
              if (otp.length !== 6) {
                throw new Error('Enter all 6 digits.');
              }
              state.step = 'success';
              state.otp = otp;
              response.setHeader('Content-Type', 'application/json');
              response.end(JSON.stringify({ ok: true }));
            } catch (error) {
              response.statusCode = 400;
              response.setHeader('Content-Type', 'application/json');
              response.end(JSON.stringify({ ok: false, message: error.message }));
            }
            return;
          }

          response.statusCode = 404;
          response.setHeader('Content-Type', 'application/json');
          response.end(JSON.stringify({ ok: false, message: 'Not found' }));
        });

        await new Promise((resolve, reject) => {
          server.once('error', reject);
          server.listen(0, '127.0.0.1', resolve);
        });
        const address = server.address();
        if (!address || typeof address === 'string') {
          throw new CanvasError('preview_server_error', 'Could not start the OTP preview server.');
        }
        const url = `http://127.0.0.1:${address.port}`;
        liveServers.set(instanceId, { server, url });
        return url;
      },
      onClose: async ({ instanceId }) => {
        const live = liveServers.get(instanceId);
        if (live) {
          live.server.close();
          liveServers.delete(instanceId);
        }
      },
    })),
  });
}

await joinSessionInstance();
