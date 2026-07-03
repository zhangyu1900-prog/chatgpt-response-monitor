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
  proxycheckKey: document.getElementById('proxycheck-key'),
  proxycheckKeyStatus: document.getElementById('proxycheck-key-status'),
  saveKey: document.getElementById('save-key'),
  clearKey: document.getElementById('clear-key'),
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

elements.saveKey.addEventListener('click', async () => {
  elements.saveKey.disabled = true;
  try {
    render(
      await sendMessage({
        type: 'CRM_SAVE_SETTINGS',
        settings: { proxycheckApiKey: elements.proxycheckKey.value }
      })
    );
    elements.proxycheckKey.value = '';
  } finally {
    elements.saveKey.disabled = false;
  }
});

elements.clearKey.addEventListener('click', async () => {
  elements.clearKey.disabled = true;
  try {
    render(await sendMessage({ type: 'CRM_CLEAR_PROXYCHECK_KEY' }));
    elements.proxycheckKey.value = '';
  } finally {
    elements.clearKey.disabled = false;
  }
});

sendMessage({ type: 'CRM_GET_STATE' }).then(render).catch(renderUnavailable);

function render(response) {
  if (!response?.state) {
    renderUnavailable();
    return;
  }

  const { summary, ipRisk, latest20, settings } = response.state;

  elements.p50FirstByte.textContent = formatDuration(summary.p50FirstByteMs);
  elements.vpnLatency.textContent = formatDuration(summary.vpnLatencyMs);
  setIndicator(elements.vpnDot, summary.vpnLatencyQuality, 'dot');
  elements.maxFirstByte.textContent = formatDuration(summary.maxFirstByteMs);

  elements.ip.textContent = ipRisk?.ip || '--';
  elements.geoLocation.textContent = ipRisk?.geoLocation?.display || '--';
  elements.score.textContent = formatRiskScore(ipRisk);
  const ipRiskQuality = response.state.ipRiskQuality || response.state.fraudRiskQuality;
  setIndicator(elements.fraudIcon, ipRiskQuality, 'risk');
  elements.fraudIcon.title = formatRiskTooltip(ipRisk, ipRiskQuality);
  elements.risk.textContent = formatRiskStatus(ipRisk);
  elements.isp.textContent = ipRisk?.ispName || '--';
  elements.flags.textContent = formatFlags(ipRisk?.proxyFlags);
  renderSettings(settings);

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
  elements.score.textContent = '风险分暂不可用';
  setIndicator(elements.fraudIcon, null, 'risk');
  elements.risk.textContent = '--';
  elements.isp.textContent = '--';
  elements.flags.textContent = '--';
  renderSettings(null);
  renderRecords([]);
}

function renderSettings(settings) {
  const hasKey = Boolean(settings?.hasProxycheckApiKey);
  elements.proxycheckKeyStatus.textContent = hasKey
    ? '已保存，将优先使用你的免费 key'
    : '未保存，可留空使用匿名免费额度';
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
  if (flags.datacenter) active.push('Datacenter');
  if (flags.abuser) active.push('Abuser');
  return active.length ? active.join(' / ') : '未标记';
}
