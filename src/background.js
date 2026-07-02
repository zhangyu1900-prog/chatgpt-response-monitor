import { applyInteractionEvent, buildIpRiskRecord } from './background-state.js';
import { fetchPublicIp } from './ip-service.js';
import { classifyFraudScore, summarizeHistory } from './metrics.js';
import { lookupScamalytics } from './scamalytics-client.js';

const HISTORY_KEY = 'crm.history';
const IP_RISK_KEY = 'crm.ipRisk';
const MIN_HISTORY_WRITE_INTERVAL_MS = 2_000;

let pendingHistory = null;
let historyWriteTimer = null;
let lastHistoryWriteAt = 0;

chrome.runtime.onInstalled.addListener(() => {
  refreshIpRisk().catch((error) => console.warn('CRM IP refresh failed', error));
});

chrome.runtime.onStartup?.addListener(() => {
  refreshIpRisk().catch((error) => console.warn('CRM IP refresh failed', error));
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  handleMessage(message)
    .then(sendResponse)
    .catch((error) => {
      sendResponse({ ok: false, error: error?.message || 'unknown_error' });
    });
  return true;
});

async function handleMessage(message) {
  if (!message || message.source !== 'crm-content') {
    return { ok: false, error: 'ignored' };
  }

  if (message.type === 'CRM_RECORD_EVENT') {
    await handleRecordEvent(message.event);
    return { ok: true };
  }

  if (message.type === 'CRM_GET_STATE') {
    return { ok: true, state: await getState() };
  }

  if (message.type === 'CRM_REFRESH_IP') {
    await refreshIpRisk();
    return { ok: true, state: await getState() };
  }

  if (message.type === 'CRM_CLEAR_HISTORY') {
    pendingHistory = [];
    await flushHistory();
    return { ok: true, state: await getState() };
  }

  return { ok: false, error: 'unknown_message' };
}

async function handleRecordEvent(event) {
  const currentHistory = pendingHistory ?? (await readHistory());
  const nextHistory = applyInteractionEvent(currentHistory, event);
  await scheduleHistoryWrite(nextHistory);
}

async function getState() {
  await flushHistory();
  const [history, ipRisk] = await Promise.all([readHistory(), readIpRisk()]);

  return {
    history,
    latest20: history.slice(-20).reverse(),
    summary: summarizeHistory(history),
    ipRisk,
    fraudRiskQuality: classifyFraudScore(ipRisk?.fraudScore)
  };
}

async function refreshIpRisk() {
  const ipRecord = await fetchPublicIp();
  const riskRecord = ipRecord.ip ? await lookupScamalytics(ipRecord.ip) : null;
  await storageSet({ [IP_RISK_KEY]: buildIpRiskRecord(ipRecord, riskRecord) });
}

async function scheduleHistoryWrite(history) {
  pendingHistory = history;
  const elapsed = Date.now() - lastHistoryWriteAt;

  if (elapsed >= MIN_HISTORY_WRITE_INTERVAL_MS) {
    await flushHistory();
    return;
  }

  if (!historyWriteTimer) {
    historyWriteTimer = setTimeout(() => {
      flushHistory().catch((error) => console.warn('CRM history write failed', error));
    }, MIN_HISTORY_WRITE_INTERVAL_MS - elapsed);
  }
}

async function flushHistory() {
  if (historyWriteTimer) {
    clearTimeout(historyWriteTimer);
    historyWriteTimer = null;
  }

  if (!pendingHistory) {
    return;
  }

  const history = pendingHistory;
  pendingHistory = null;
  lastHistoryWriteAt = Date.now();
  await storageSet({ [HISTORY_KEY]: history });
}

async function readHistory() {
  const result = await storageGet(HISTORY_KEY);
  return Array.isArray(result[HISTORY_KEY]) ? result[HISTORY_KEY] : [];
}

async function readIpRisk() {
  const result = await storageGet(IP_RISK_KEY);
  return result[IP_RISK_KEY] || buildIpRiskRecord({ ip: null, checkedAt: 0, source: null, errorKind: null });
}

function storageGet(keys) {
  return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
}

function storageSet(values) {
  return new Promise((resolve) => chrome.storage.local.set(values, resolve));
}
