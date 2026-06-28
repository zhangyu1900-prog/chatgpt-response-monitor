const elements = {
  refresh: document.getElementById('refresh'),
  clear: document.getElementById('clear'),
  avgTotal: document.getElementById('avg-total'),
  medianTotal: document.getElementById('median-total'),
  maxTotal: document.getElementById('max-total'),
  ip: document.getElementById('ip'),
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

  elements.avgTotal.textContent = formatDuration(summary.averageTotalMs);
  elements.medianTotal.textContent = formatDuration(summary.medianTotalMs);
  elements.maxTotal.textContent = formatDuration(summary.maxTotalMs);

  elements.ip.textContent = ipRisk?.ip || '--';
  elements.score.textContent =
    ipRisk?.fraudScore === null || ipRisk?.fraudScore === undefined
      ? '评分暂不可用'
      : `${ipRisk.fraudScore}/100`;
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

    const total = document.createElement('span');
    const endAt = record.completedAt ?? record.failedAt ?? null;
    total.textContent = formatDuration(Number.isFinite(endAt) ? endAt - record.startedAt : null);

    row.append(status, firstByte, total);
    fragment.appendChild(row);
  }

  elements.records.appendChild(fragment);
}

function renderUnavailable() {
  elements.avgTotal.textContent = '--';
  elements.medianTotal.textContent = '--';
  elements.maxTotal.textContent = '--';
  elements.ip.textContent = '--';
  elements.score.textContent = '评分暂不可用';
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

function formatFlags(flags = {}) {
  const active = [];
  if (flags.proxy) active.push('Proxy');
  if (flags.vpn) active.push('VPN');
  if (flags.tor) active.push('Tor');
  return active.length ? active.join(' / ') : '未标记';
}
