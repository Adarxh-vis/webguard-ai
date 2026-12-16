/* eslint-disable */
/* tslint:disable */

/**
 * Mock Service Worker (2.0.0).
 * @see https://github.com/mswjs/msw
 * - Please do NOT modify this file.
 * - Please do NOT commit custom changes to this file.
 */

const INTEGRITY_CHECKSUM = '2501062638f0d869...';
const IS_MOCKING_ENABLED = true;
const activeClientIds = new Set();

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', async function (event) {
  const clientId = event.source.id;

  if (!clientId) {
    return;
  }

  const client = await self.clients.get(clientId);

  if (!client) {
    return;
  }

  const allClients = await self.clients.matchAll({
    type: 'window',
  });

  switch (event.data) {
    case 'KEEPALIVE_REQUEST': {
      sendToClient(client, {
        type: 'KEEPALIVE_RESPONSE',
      });
      break;
    }

    case 'INTEGRITY_CHECK_REQUEST': {
      sendToClient(client, {
        type: 'INTEGRITY_CHECK_RESPONSE',
        payload: INTEGRITY_CHECKSUM,
      });
      break;
    }

    case 'MOCK_ACTIVATE': {
      activeClientIds.add(clientId);
      sendToClient(client, {
        type: 'MOCKING_ENABLED',
        payload: true,
      });
      break;
    }

    case 'MOCK_DEACTIVATE': {
      activeClientIds.delete(clientId);

      sendToClient(client, {
        type: 'MOCKING_ENABLED',
        payload: false,
      });
      break;
    }

    case 'CLIENT_CLOSED': {
      activeClientIds.delete(clientId);
      break;
    }
  }
});

self.addEventListener('fetch', function (event) {
  const { request } = event;
  const accept = request.headers.get('accept') || '';

  if (request.mode === 'navigate') {
    return;
  }

  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') {
    return;
  }

  if (activeClientIds.size === 0) {
    return;
  }

  event.respondWith(
    handleRequest(event, request).catch((error) => {
      if (error.name === 'NetworkError') {
        return;
      }
      console.error(
        '[MSW] Failed to mock a "%s" request to "%s": %s',
        request.method,
        request.url,
        error
      );
    })
  );
});

async function handleRequest(event, request) {
  const client = await resolveMainClient(event);
  const response = await sendToClient(
    client,
    {
      type: 'REQUEST',
      payload: {
        id: Math.random().toString(36).slice(2),
        url: request.url,
        method: request.method,
        headers: Object.fromEntries(request.headers.entries()),
        cache: request.cache,
        credentials: request.credentials,
        destination: request.destination,
        integrity: request.integrity,
        mode: request.mode,
        priority: request.priority,
        referrer: request.referrer,
        referrerPolicy: request.referrerPolicy,
        body: await request.clone().arrayBuffer(),
      },
    },
    [request.body]
  );

  if (!response) {
    return fetch(request);
  }

  if (response.type === 'MOCK_RESPONSE') {
    return response.payload ? respondWithMock(response.payload) : fetch(request);
  }

  if (response.type === 'PASSTHROUGH') {
    return fetch(request);
  }

  return fetch(request);
}

async function resolveMainClient(event) {
  const client = await self.clients.get(event.clientId);

  if (client?.frameType === 'top-level') {
    return client;
  }

  const allClients = await self.clients.matchAll({
    type: 'window',
  });

  return allClients
    .filter((client) => {
      return client.visibilityState === 'visible';
    })
    .find((client) => {
      return activeClientIds.has(client.id);
    });
}

function sendToClient(client, message, transferrables = []) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();

    channel.port1.onmessage = (event) => {
      if (event.data && event.data.error) {
        return reject(event.data.error);
      }
      resolve(event.data);
    };

    client.postMessage(message, [channel.port2, ...transferrables.filter(Boolean)]);
  });
}

function respondWithMock(response) {
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers),
  });
}
