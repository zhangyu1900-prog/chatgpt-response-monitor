const elements = {
  refresh: document.getElementById('refresh'),
  clear: document.getElementById('clear'),
  p50FirstByte: document.getElementById('p50-first-byte'),
  vpnLatency: document.getElementById('vpn-latency'),
  vpnDot: document.getElementById('vpn-dot'),
  maxFirstByte: document.getElementById('max-first-byte'),
  ip: document.getElementById('ip'),
  geoLocation: document.getElementById('geo-location'),
  fraudIcon: document.getElementById('fraud-icon'),
  score: document.getElementById('score'),
  risk: document.getElementById('risk'),
  isp: document.getElementById('isp'),
  flags: document.getElementById('flags'),
  records: document.getElementById('records')
};

elements.refresh.addEventListener('click', async () => {
  elements.refresh.disabled = true;
  try {
    render(await sendMessage({ type: 'CRM_REFRESH_IP' }));
  } finally {
    elements.refresh.disabled = false;
  }
});

elements.clear.addEventListener('click', async () => {
  render(await sendMessage({ type: 'CRM_CLEAR_HISTORY' }));
});

sendMessage({ type: 'CRM_GET_STATE' }).then(render).catch(renderUnavailable);

function render(response) {
  if (!response?.state) {
    renderUnavailable();
    return;
  }

  const { summary, ipRisk, latest20 } = response.state;

  elements.p50FirstByte.textContent = formatDuration(summary.p50FirstByteMs);
  elements.vpnLatency.textContent = formatDuration(summary.vpnLatencyMs);
  setIndicator(elements.vpnDot, summary.vpnLatencyQuality, 'dot');
  elements.maxFirstByte.textContent = formatDuration(summary.maxFirstByteMs);

  elements.ip.textContent = ipRisk?.ip || '--';
  elements.geoLocation.textContent = ipRisk?.geoLocation?.display || '--';
  elements.score.textContent =
    ipRisk?.fraudScore === null || ipRisk?.fraudScore === undefined
      ? '评分暂不可用'
      : `${ipRisk.fraudScore}/100`;
  setIndicator(elements.fraudIcon, response.state.fraudRiskQuality, 'risk');
  elements.risk.textContent = ipRisk?.riskLabel || '--';
  elements.isp.textContent = ipRisk?.ispName || '--';
  elements.flags.textContent = formatFlags(ipRisk?.proxyFlags);

  renderRecords(latest20 || []);
}

function renderRecords(records) {
  elements.records.replaceChildren();

  if (records.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = '暂无记录';
    elements.records.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const record of records) {
    const row = document.createElement('div');
    row.className = 'record';

    const status = document.createElement('strong');
    status.textContent = formatStatus(record.status);

    const firstByte = document.createElement('span');
    firstByte.textContent = formatDuration(
      Number.isFinite(record.firstByteAt) ? record.firstByteAt - record.startedAt : null
    );

    const vpnLatency = document.createElement('span');
    vpnLatency.textContent = firstByte.textContent;

    row.append(status, firstByte, vpnLatency);
    fragment.appendChild(row);
  }

  elements.records.appendChild(fragment);
}

function renderUnavailable() {
  elements.p50FirstByte.textContent = '--';
  elements.vpnLatency.textContent = '--';
  setIndicator(elements.vpnDot, null, 'dot');
  elements.maxFirstByte.textContent = '--';
  elements.ip.textContent = '--';
  elements.geoLocation.textContent = '--';
  elements.score.textContent = '评分暂不可用';
  setIndicator(elements.fraudIcon, null, 'risk');
  elements.risk.textContent = '--';
  elements.isp.textContent = '--';
  elements.flags.textContent = '--';
  renderRecords([]);
}

function sendMessage(message) {
  return chrome.runtime.sendMessage({ source: 'crm-content', ...message });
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

function formatStatus(status) {
  if (status === 'completed') {
    return '完成';
  }
  if (status === 'failed') {
    return '失败';
  }
  if (status === 'streaming') {
    return '生成中';
  }
  return '等待';
}

function setIndicator(element, quality, kind) {
  const color = ['green', 'yellow', 'red', 'gray'].includes(quality?.color)
    ? quality.color
    : 'gray';
  element.className = `${kind === 'risk' ? 'risk-icon' : 'status-dot'} indicator-${color}`;
  element.title = quality?.tooltip || '暂无说明';
  if (kind === 'risk') {
    element.textContent = quality?.symbol || '?';
    element.setAttribute('aria-label', quality?.label || '未知');
  }
}

function formatFlags(flags = {}) {
  const active = [];
  if (flags.proxy) active.push('Proxy');
  if (flags.vpn) active.push('VPN');
  if (flags.tor) active.push('Tor');
  return active.length ? active.join(' / ') : '未标记';
}
