(() => {
  const INPAGE_SOURCE = 'crm-inpage-monitor';
  const CONTENT_SOURCE = 'crm-content';
  const FIRST_BYTE_WAIT_MS = 30_000;
  const OVERLAY_DRAG_MARGIN = 8;

  let shadow = null;
  let collapsed = false;
  let refreshTimer = null;

  injectInpageMonitor();
  window.addEventListener('message', handleWindowMessage);
  whenRootAvailable(createPanel);

  function injectInpageMonitor() {
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('src/inpage-monitor.js');
    script.async = false;
    script.onload = () => script.remove();
    whenRootAvailable(() => (document.documentElement || document.head).appendChild(script));
  }

  function handleWindowMessage(event) {
    if (event.source !== window || event.data?.source !== INPAGE_SOURCE) {
      return;
    }

    const { type, id, at, transport } = event.data;
    if (!['started', 'firstByte', 'completed', 'failed'].includes(type) || !id) {
      return;
    }

    chrome.runtime.sendMessage({
      source: CONTENT_SOURCE,
      type: 'CRM_RECORD_EVENT',
      event: {
        type,
        id,
        at,
        transport,
        endpointType: 'chatgpt',
        errorKind: sanitizeErrorKind(event.data.errorKind)
      }
    });
  }

  function createPanel() {
    if (document.getElementById('crm-overlay-host')) {
      return;
    }

    const host = document.createElement('div');
    host.id = 'crm-overlay-host';
    host.style.all = 'initial';
    document.documentElement.appendChild(host);

    shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        .panel {
          position: fixed;
          top: 14px;
          right: 14px;
          z-index: 2147483647;
          width: 268px;
          color: #f7f7f2;
          background: rgba(24, 27, 30, 0.92);
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 8px;
          box-shadow: 0 12px 36px rgba(0, 0, 0, 0.28);
          font: 12px/1.45 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          overflow: hidden;
          backdrop-filter: blur(14px);
        }
        .topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 8px 10px;
          background: rgba(255, 255, 255, 0.08);
          cursor: move;
          touch-action: none;
          user-select: none;
        }
        .title {
          font-size: 12px;
          font-weight: 650;
          letter-spacing: 0;
          white-space: nowrap;
        }
        .actions {
          display: flex;
          gap: 4px;
          cursor: default;
        }
        button {
          width: 26px;
          height: 26px;
          border: 0;
          border-radius: 6px;
          color: #f7f7f2;
          background: rgba(255, 255, 255, 0.12);
          cursor: pointer;
          font: inherit;
        }
        button:hover { background: rgba(255, 255, 255, 0.2); }
        .body {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          padding: 10px;
        }
        .row {
          min-width: 0;
        }
        .label {
          color: rgba(247, 247, 242, 0.66);
          font-size: 11px;
          white-space: nowrap;
        }
        .value {
          margin-top: 2px;
          color: #ffffff;
          font-size: 13px;
          font-weight: 700;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .value-with-indicator {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .status-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          flex: 0 0 auto;
          background: #8a8f87;
          box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.12);
        }
        .risk-icon {
          display: inline-grid;
          place-items: center;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          flex: 0 0 auto;
          color: #101315;
          background: #8a8f87;
          font-size: 11px;
          font-weight: 800;
        }
        .indicator-green { background: #23c46b; }
        .indicator-yellow { background: #f5c542; }
        .indicator-red { background: #f05a4f; }
        .indicator-gray { background: #8a8f87; color: #ffffff; }
        .wide { grid-column: span 2; }
        .collapsed .body { display: none; }
      </style>
      <section class="panel" part="panel">
        <div class="topbar">
          <div class="title">ChatGPT 响应</div>
          <div class="actions">
            <button type="button" data-action="refresh" title="刷新 IP">R</button>
            <button type="button" data-action="toggle" title="折叠">-</button>
          </div>
        </div>
        <div class="body">
          <div class="row">
            <div class="label">首响</div>
            <div class="value" data-field="firstByte">--</div>
          </div>
          <div class="row">
            <div class="label">VPN 延迟</div>
            <div class="value value-with-indicator">
              <span class="status-dot indicator-gray" data-field="vpnDot" title="暂无 VPN 延迟数据"></span>
              <span data-field="vpnLatency">--</span>
            </div>
          </div>
          <div class="row wide">
            <div class="label">公网 IP</div>
            <div class="value" data-field="ip">--</div>
          </div>
          <div class="row">
            <div class="label">IP 风险分</div>
            <div class="value value-with-indicator">
              <span class="risk-icon indicator-gray" data-field="fraudIcon" title="IP 风险分暂不可用">?</span>
              <span data-field="score">--</span>
            </div>
          </div>
          <div class="row">
            <div class="label">风险</div>
            <div class="value" data-field="risk">--</div>
          </div>
        </div>
      </section>
    `;

    const panel = shadow.querySelector('.panel');
    const topbar = shadow.querySelector('.topbar');
    const toggleButton = shadow.querySelector('[data-action="toggle"]');
    const refreshButton = shadow.querySelector('[data-action="refresh"]');

    enablePanelDrag(panel, topbar);

    toggleButton.addEventListener('click', () => {
      collapsed = !collapsed;
      panel.classList.toggle('collapsed', collapsed);
      toggleButton.textContent = collapsed ? '+' : '-';
      clampPanelToViewport(panel);
    });

    refreshButton.addEventListener('click', () => {
      sendMessage({ type: 'CRM_REFRESH_IP' }).then(renderState).catch(() => {});
    });

    refreshOverlay();
    refreshTimer = window.setInterval(refreshOverlay, 1_000);
    window.addEventListener('pagehide', () => window.clearInterval(refreshTimer), { once: true });
    window.addEventListener('resize', () => clampPanelToViewport(panel));
  }

  function enablePanelDrag(panel, topbar) {
    const positionHelpers = globalThis.CRMOverlayPosition;
    if (!panel || !topbar || !positionHelpers?.getDraggedPanelPosition) {
      return;
    }

    let dragState = null;

    topbar.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || isButtonTarget(event.target)) {
        return;
      }

      const rect = panel.getBoundingClientRect();
      dragState = {
        pointerId: event.pointerId,
        startPointer: { x: event.clientX, y: event.clientY },
        startPosition: { left: rect.left, top: rect.top },
        panelSize: { width: rect.width, height: rect.height }
      };

      panel.style.left = `${Math.round(rect.left)}px`;
      panel.style.top = `${Math.round(rect.top)}px`;
      panel.style.right = 'auto';
      topbar.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });

    topbar.addEventListener('pointermove', (event) => {
      if (!dragState || event.pointerId !== dragState.pointerId) {
        return;
      }

      const nextPosition = positionHelpers.getDraggedPanelPosition(
        dragState.startPosition,
        dragState.startPointer,
        { x: event.clientX, y: event.clientY },
        dragState.panelSize,
        getViewportSize(),
        OVERLAY_DRAG_MARGIN
      );

      panel.style.left = `${Math.round(nextPosition.left)}px`;
      panel.style.top = `${Math.round(nextPosition.top)}px`;
      event.preventDefault();
    });

    topbar.addEventListener('pointerup', endDrag);
    topbar.addEventListener('pointercancel', endDrag);

    function endDrag(event) {
      if (!dragState || event.pointerId !== dragState.pointerId) {
        return;
      }

      topbar.releasePointerCapture?.(event.pointerId);
      dragState = null;
    }
  }

  function clampPanelToViewport(panel) {
    const positionHelpers = globalThis.CRMOverlayPosition;
    if (!panel || !panel.style.left || !positionHelpers?.clampPanelPosition) {
      return;
    }

    const rect = panel.getBoundingClientRect();
    const nextPosition = positionHelpers.clampPanelPosition(
      { left: rect.left, top: rect.top },
      { width: rect.width, height: rect.height },
      getViewportSize(),
      OVERLAY_DRAG_MARGIN
    );

    panel.style.left = `${Math.round(nextPosition.left)}px`;
    panel.style.top = `${Math.round(nextPosition.top)}px`;
    panel.style.right = 'auto';
  }

  function getViewportSize() {
    return {
      width: window.innerWidth || document.documentElement.clientWidth,
      height: window.innerHeight || document.documentElement.clientHeight
    };
  }

  function isButtonTarget(target) {
    return typeof target?.closest === 'function' && target.closest('button');
  }

  async function refreshOverlay() {
    try {
      renderState(await sendMessage({ type: 'CRM_GET_STATE' }));
    } catch {
      window.clearInterval(refreshTimer);
    }
  }

  function renderState(response) {
    if (!shadow || !response?.state) {
      return;
    }

    const state = response.state;
    const latest = state.history?.at(-1) || null;
    const latency = latest ? getLatency(latest) : null;
    const ipRisk = state.ipRisk || {};
    const summary = state.summary || {};
    const vpnQuality = summary.vpnLatencyQuality || {};
    const fraudQuality = state.ipRiskQuality || state.fraudRiskQuality || {};

    setField('firstByte', formatFirstByte(latency));
    setField('vpnLatency', formatDuration(summary.vpnLatencyMs));
    setIndicator('vpnDot', vpnQuality, 'dot');
    setField('ip', formatIpWithLocation(ipRisk));
    setField('score', formatRiskScore(ipRisk));
    const riskIcon = setIndicator('fraudIcon', fraudQuality, 'risk');
    if (riskIcon) {
      riskIcon.title = formatRiskTooltip(ipRisk, fraudQuality);
    }
    setField('risk', formatRiskStatus(ipRisk));
  }

  function sendMessage(message) {
    return chrome.runtime.sendMessage({ source: CONTENT_SOURCE, ...message });
  }

  function getLatency(record) {
    const now = Date.now();
    const firstByteMs = Number.isFinite(record.firstByteAt)
      ? record.firstByteAt - record.startedAt
      : null;
    const finished = record.status === 'completed' || record.status === 'failed';

    return {
      firstByteMs,
      waitingForFirstByte: !finished && firstByteMs === null && now - record.startedAt > FIRST_BYTE_WAIT_MS,
      status: record.status
    };
  }

  function formatFirstByte(latency) {
    if (!latency) {
      return '--';
    }
    if (latency.firstByteMs !== null) {
      return formatDuration(latency.firstByteMs);
    }
    return latency.waitingForFirstByte ? '等待中' : '--';
  }

  function formatDuration(ms) {
    if (!Number.isFinite(ms)) {
      return '--';
    }
    if (ms < 1_000) {
      return `${Math.max(0, Math.round(ms))} ms`;
    }
    return `${(ms / 1_000).toFixed(1)} s`;
  }

  function formatIpWithLocation(ipRisk) {
    if (!ipRisk?.ip) {
      return '--';
    }

    const location = ipRisk.geoLocation?.display;
    return location ? `${ipRisk.ip} · ${location}` : ipRisk.ip;
  }
  function formatRiskScore(ipRisk) {
    const score = Number.isFinite(ipRisk?.riskScore) ? ipRisk.riskScore : ipRisk?.fraudScore;
    if (!Number.isFinite(score)) {
      return formatProviderError(ipRisk?.providerError) || '风险分暂不可用';
    }

    const prefix = ipRisk?.riskScoreKind === 'estimated' ? '约 ' : '';
    return `${prefix}${score}/100`;
  }

  function formatRiskStatus(ipRisk) {
    if (ipRisk?.riskLabel) {
      return formatRiskLabel(ipRisk.riskLabel);
    }
    return formatProviderError(ipRisk?.providerError) || '--';
  }

  function formatRiskTooltip(ipRisk, quality) {
    const parts = [];
    if (quality?.tooltip) {
      parts.push(quality.tooltip);
    }
    if (ipRisk?.source) {
      const suffix = ipRisk.riskScoreKind === 'estimated' ? '（估算）' : '';
      parts.push(`数据源：${ipRisk.source}${suffix}`);
    }
    if (Number.isFinite(ipRisk?.checkedAt)) {
      parts.push(`刷新：${new Date(ipRisk.checkedAt).toLocaleString('zh-CN')}`);
    }
    if (ipRisk?.providerError?.message) {
      parts.push(`错误：${ipRisk.providerError.message}`);
    }
    return parts.join('\n') || '暂无说明';
  }

  function formatRiskLabel(label) {
    if (label === 'low') {
      return '低';
    }
    if (label === 'medium') {
      return '中';
    }
    if (label === 'high') {
      return '高';
    }
    return label;
  }

  function formatProviderError(providerError) {
    if (providerError?.kind === 'rate_limited') {
      return '额度受限';
    }
    if (providerError?.kind === 'forbidden') {
      return '数据源拒绝';
    }
    if (providerError?.kind === 'network_error') {
      return '网络不可用';
    }
    if (providerError?.kind === 'all_providers_failed') {
      return '查询失败';
    }
    return providerError ? '查询失败' : null;
  }

  function setField(name, value) {
    const element = shadow.querySelector(`[data-field="${name}"]`);
    if (element) {
      element.textContent = value;
      element.title = value;
    }
  }

  function setIndicator(name, quality, kind) {
    const element = shadow.querySelector(`[data-field="${name}"]`);
    if (!element) {
      return;
    }

    const color = ['green', 'yellow', 'red', 'gray'].includes(quality.color)
      ? quality.color
      : 'gray';
    element.className = `${kind === 'risk' ? 'risk-icon' : 'status-dot'} indicator-${color}`;
    element.title = quality.tooltip || '暂无说明';
    if (kind === 'risk') {
      element.textContent = quality.symbol || '?';
      element.setAttribute('aria-label', quality.label || '未知');
    }
    return element;
  }

  function sanitizeErrorKind(value) {
    return typeof value === 'string' && /^[a-z0-9_-]{1,40}$/i.test(value) ? value : null;
  }

  function whenRootAvailable(callback) {
    if (document.documentElement || document.head) {
      callback();
      return;
    }

    const observer = new MutationObserver(() => {
      if (document.documentElement || document.head) {
        observer.disconnect();
        callback();
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  }
})();
