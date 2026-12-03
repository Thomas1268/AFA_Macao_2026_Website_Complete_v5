// 🔗 Google Apps Script API URL (Replace with 2026 AFA Macao live sheet endpoint when published)
const SCRIPT_URL = '';
const CACHE_KEY = 'afa_macao_2026_standings_cache';

async function fetchWithRetry(url, retries = 2, delay = 1000) {
  for (let i = 0; i <= retries; i++) {
    try {
      const response = await fetch(url, { method: 'GET', redirect: 'follow' });
      if (response.ok) return await response.json();
    } catch (err) {
      if (i === retries) throw err;
      await new Promise(res => setTimeout(res, delay));
    }
  }
}

async function fetchGoogleSheetData() {
  const standingObj = document.getElementById('standing-tbody');
  const rankingObj = document.getElementById('ranking-tbody');
  if (!standingObj && !rankingObj) return;

  if (!SCRIPT_URL) {
    if (standingObj) standingObj.innerHTML = '<tr><td colspan="8" class="loading-text">OFFICIAL DRAW ON 7 DEC 2026 (19:00) • LIVE SCORING STARTS 8 DEC 13:00</td></tr>';
    if (rankingObj) rankingObj.innerHTML = '<tr><td colspan="2" class="loading-text">GROUP RANKINGS SYNC LIVE DURING COMPETITION</td></tr>';
    return;
  }

  const cachedData = localStorage.getItem(CACHE_KEY);
  if (cachedData) {
    try {
      const rows = JSON.parse(cachedData);
      renderStandingTable(rows);
      renderRankingTable(rows);
    } catch (e) {
      console.warn("Cache parse error", e);
    }
  }

  try {
    const rows = await fetchWithRetry(`${SCRIPT_URL}?t=${new Date().getTime()}`, 2, 1000);
    if (Array.isArray(rows) && rows.length > 0) {
      renderStandingTable(rows);
      renderRankingTable(rows);
      localStorage.setItem(CACHE_KEY, JSON.stringify(rows));
    }
  } catch (err) {
    console.error("Fetch failed:", err);
  }
}

function cleanValue(val) {
  if (val === undefined || val === null) return '0';
  const str = String(val).trim();
  if (str.includes('1899-') || str.includes('T') || str.includes('Z')) return '0';
  return str || '0';
}

function renderStandingTable(rows) {
  const tbody = document.getElementById('standing-tbody');
  if (!tbody) return;
  let html = '';

  for (let i = 5; i < rows.length && i <= 28; i++) {
    if (!rows[i] || rows[i].length === 0) continue;
    const teamName = rows[i][0] ? String(rows[i][0]).trim() : '';
    const teamNo = rows[i][1] ? String(rows[i][1]).trim() : '';
    if (teamName.toLowerCase().includes('team name') || teamNo.toLowerCase().includes('team number')) continue;
    if (!teamName && !teamNo) {
      html += `<tr class="group-divider"><td colspan="8"></td></tr>`;
      continue;
    }
    html += `
      <tr>
        <td style="text-align: left; padding-left: 10px; font-weight: bold;">${teamName}</td>
        <td>${teamNo}</td>
        <td>${cleanValue(rows[i][4])}</td>
        <td>${cleanValue(rows[i][5])}</td>
        <td>${cleanValue(rows[i][6])}</td>
        <td class="highlight-pts">${cleanValue(rows[i][7])}</td>
        <td>${cleanValue(rows[i][8])}</td>
        <td>${cleanValue(rows[i][9])}</td>
      </tr>
    `;
  }
  tbody.innerHTML = html || '<tr><td colspan="8">No data available</td></tr>';
}

function renderRankingTable(rows) {
  const tbody = document.getElementById('ranking-tbody');
  if (!tbody) return;
  let html = '';
  let currentGroup = '';

  for (let i = 4; i < rows.length; i++) {
    if (!rows[i]) continue;
    let rankTitle = rows[i][12] ? String(rows[i][12]).trim() : '';
    let teamName = rows[i][15] || rows[i][13] || rows[i][14] || '';
    teamName = String(teamName).trim();

    if (!rankTitle || !/place|first|second|third|thrid|fourth|fifth/i.test(rankTitle)) continue;

    const groupMatch = rankTitle.match(/Group\s+[A-D]/i);
    const groupName = groupMatch ? groupMatch[0].toUpperCase() : '';
    if (groupName && groupName !== currentGroup) {
      currentGroup = groupName;
      html += `<tr class="rank-group-header"><td colspan="2">${currentGroup}</td></tr>`;
    }

    let displayRank = rankTitle
      .replace(/Group\s+[A-D]\s+/i, '')
      .replace(/First Place/i, '1st Place')
      .replace(/Second Place/i, '2nd Place')
      .replace(/Thrid Place|Third Place/i, '3rd Place')
      .replace(/Fourth Place/i, '4th Place')
      .replace(/Fifth Place/i, '5th Place');

    let badgeClass = 'badge-normal';
    if (rankTitle.toLowerCase().includes('first')) badgeClass = 'badge-1st';
    else if (rankTitle.toLowerCase().includes('second')) badgeClass = 'badge-2nd';

    html += `
      <tr>
        <td style="text-align: left; padding-left: 10px;">
          <span class="rank-badge ${badgeClass}">${displayRank}</span>
        </td>
        <td style="font-weight: 600;">${teamName || '-'}</td>
      </tr>
    `;
  }
  tbody.innerHTML = html || '<tr><td colspan="2">No ranking data yet</td></tr>';
}

document.addEventListener("DOMContentLoaded", () => {
  fetchGoogleSheetData();
  setInterval(fetchGoogleSheetData, 30000);
});
