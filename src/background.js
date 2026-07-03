import { applyInteractionEvent, buildIpRiskRecord } from './background-state.js';
import { fetchPublicIp } from './ip-service.js';
import { classifyIpRiskScore, summarizeHistory } from './metrics.js';
import { lookupIpRisk } from './ip-risk-service.js';
import { createPublicSettings, sanitizeSettings } from './settings.js';

const HISTORY_KEY = 'crm.history';
const IP_RISK_KEY = 'crm.ipRisk';
const SETTINGS_KEY = 'crm.settings';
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

  if (message.type === 'CRM_SAVE_SETTINGS') {
    await saveSettings(message.settings);
    return { ok: true, state: await getState() };
  }

  if (message.type === 'CRM_CLEAR_PROXYCHECK_KEY') {
    await saveSettings({ proxycheckApiKey: '' });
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
  const [history, ipRisk, settings] = await Promise.all([
    readHistory(),
    readIpRisk(),
    readSettings()
  ]);
  const ipRiskQuality = classifyIpRiskScore(ipRisk?.riskScore ?? ipRisk?.fraudScore, {
    riskScoreKind: ipRisk?.riskScoreKind,
    providerError: ipRisk?.providerError
  });

  return {
    history,
    latest20: history.slice(-20).reverse(),
    summary: summarizeHistory(history),
    ipRisk,
    settings: createPublicSettings(settings),
    ipRiskQuality,
    fraudRiskQuality: ipRiskQuality
  };
}

async function refreshIpRisk() {
  const ipRecord = await fetchPublicIp();
  const previousIpRisk = await readIpRisk();
  const settings = await readSettings();
  const riskRecord = ipRecord.ip
    ? await lookupIpRisk(ipRecord.ip, { proxycheckApiKey: settings.proxycheckApiKey })
    : null;
  await storageSet({ [IP_RISK_KEY]: buildIpRiskRecord(ipRecord, riskRecord, previousIpRisk) });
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

async function readSettings() {
  const result = await storageGet(SETTINGS_KEY);
  return sanitizeSettings(result[SETTINGS_KEY] || {});
}

async function saveSettings(settings) {
  await storageSet({ [SETTINGS_KEY]: sanitizeSettings(settings) });
}

function storageGet(keys) {
  return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
}

function storageSet(values) {
  return new Promise((resolve) => chrome.storage.local.set(values, resolve));
}