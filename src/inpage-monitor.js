(() => {
  if (window.__CRM_MONITOR_INSTALLED__) {
    return;
  }
  window.__CRM_MONITOR_INSTALLED__ = true;

  const SOURCE = 'crm-inpage-monitor';
  const ENDPOINT_MARKERS = [
    '/backend-api/conversation',
    '/backend-api/f/conversation',
    '/backend-anon/conversation',
    '/api/conversation'
  ];

  const originalFetch = window.fetch?.bind(window);
  const OriginalXMLHttpRequest = window.XMLHttpRequest;
  const OriginalWebSocket = window.WebSocket;

  if (originalFetch) {
    window.fetch = async (...args) => {
      const target = getRequestTarget(args[0]);
      if (!isChatGptEndpoint(target)) {
        return originalFetch(...args);
      }

      const id = createId('fetch');
      postEvent({ type: 'started', id, transport: 'fetch' });

      try {
        const response = await originalFetch(...args);
        observeFetchResponse(response, id);
        return response;
      } catch (error) {
        postEvent({ type: 'failed', id, transport: 'fetch', errorKind: normalizeError(error) });
        throw error;
      }
    };
  }

  if (OriginalXMLHttpRequest) {
    const originalOpen = OriginalXMLHttpRequest.prototype.open;
    const originalSend = OriginalXMLHttpRequest.prototype.send;

    OriginalXMLHttpRequest.prototype.open = function open(method, url, ...rest) {
      this.__crmUrl = getRequestTarget(url);
      return originalOpen.call(this, method, url, ...rest);
    };

    OriginalXMLHttpRequest.prototype.send = function send(...args) {
      if (!isChatGptEndpoint(this.__crmUrl)) {
        return originalSend.apply(this, args);
      }

      const id = createId('xhr');
      let firstByteSent = false;
      let done = false;

      postEvent({ type: 'started', id, transport: 'xhr' });

      this.addEventListener('readystatechange', () => {
        if (!firstByteSent && this.readyState >= 2) {
          firstByteSent = true;
          postEvent({ type: 'firstByte', id, transport: 'xhr' });
        }
      });

      this.addEventListener('loadend', () => {
        if (done) {
          return;
        }
        done = true;
        if (!firstByteSent) {
          postEvent({ type: 'firstByte', id, transport: 'xhr' });
        }
        postEvent({ type: 'completed', id, transport: 'xhr' });
      });

      for (const eventName of ['error', 'abort', 'timeout']) {
        this.addEventListener(eventName, () => {
          if (done) {
            return;
          }
          done = true;
          postEvent({ type: 'failed', id, transport: 'xhr', errorKind: eventName });
        });
      }

      return originalSend.apply(this, args);
    };
  }

  if (OriginalWebSocket) {
    function MonitoredWebSocket(url, protocols) {
      const socket =
        protocols === undefined
          ? new OriginalWebSocket(url)
          : new OriginalWebSocket(url, protocols);
      const target = getRequestTarget(url);

      if (!isChatGptEndpoint(target) && !isLikelyChatGptSocket(target)) {
        return socket;
      }

      const id = createId('websocket');
      let firstByteSent = false;

      postEvent({ type: 'started', id, transport: 'websocket' });

      socket.addEventListener('message', () => {
        if (!firstByteSent) {
          firstByteSent = true;
          postEvent({ type: 'firstByte', id, transport: 'websocket' });
        }
      });

      socket.addEventListener('close', () => {
        postEvent({ type: 'completed', id, transport: 'websocket' });
      });

      socket.addEventListener('error', () => {
        postEvent({
          type: 'failed',
          id,
          transport: 'websocket',
          errorKind: 'websocket_error'
        });
      });

      return socket;
    }

    MonitoredWebSocket.prototype = OriginalWebSocket.prototype;
    for (const key of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) {
      Object.defineProperty(MonitoredWebSocket, key, { value: OriginalWebSocket[key] });
    }
    window.WebSocket = MonitoredWebSocket;
  }

  function observeFetchResponse(response, id) {
    if (!response?.body || typeof response.clone !== 'function') {
      postEvent({ type: 'firstByte', id, transport: 'fetch' });
      postEvent({ type: 'completed', id, transport: 'fetch' });
      return;
    }

    let firstByteSent = false;

    try {
      const reader = response.clone().body.getReader();
      readResponseClone(reader, id, () => {
        firstByteSent = true;
      }).catch(() => {
        postEvent({
          type: 'failed',
          id,
          transport: 'fetch',
          errorKind: firstByteSent ? 'stream_read_error' : 'network_error'
        });
      });
    } catch {
      postEvent({ type: 'firstByte', id, transport: 'fetch' });
      postEvent({ type: 'completed', id, transport: 'fetch' });
    }
  }

  async function readResponseClone(reader, id, markFirstByteSent) {
    let firstByteSent = false;

    for (;;) {
      const { done } = await reader.read();
      if (done) {
        break;
      }
      if (!firstByteSent) {
        firstByteSent = true;
        markFirstByteSent();
        postEvent({ type: 'firstByte', id, transport: 'fetch' });
      }
    }

    if (!firstByteSent) {
      postEvent({ type: 'firstByte', id, transport: 'fetch' });
    }
    postEvent({ type: 'completed', id, transport: 'fetch' });
  }

  function postEvent(event) {
    window.postMessage(
      {
        source: SOURCE,
        at: Date.now(),
        endpointType: 'chatgpt',
        ...event
      },
      window.location.origin
    );
  }

  function getRequestTarget(input) {
    if (typeof input === 'string') {
      return input;
    }
    if (input instanceof URL) {
      return input.href;
    }
    return input?.url || '';
  }

  function isChatGptEndpoint(target) {
    try {
      const url = new URL(target, window.location.href);
      return isChatGptHost(url) && ENDPOINT_MARKERS.some((marker) => url.pathname.includes(marker));
    } catch {
      return false;
    }
  }

  function isLikelyChatGptSocket(target) {
    try {
      const url = new URL(target, window.location.href);
      return isChatGptHost(url) && /socket|conversation|stream/i.test(url.pathname);
    } catch {
      return false;
    }
  }

  function isChatGptHost(url) {
    return url.hostname === 'chatgpt.com' || url.hostname.endsWith('.chatgpt.com');
  }

  function normalizeError(error) {
    if (error?.name === 'AbortError') {
      return 'abort';
    }
    return 'network_error';
  }

  function createId(prefix) {
    const random =
      window.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
    return `crm-${prefix}-${Date.now()}-${random}`;
  }
})();
