/* ==========================================================================
   India UPI Ecosystem Analytics — Interactive Dashboard Logic
   Powered by Chart.js 4 + pre-aggregated star schema (window.UPI_DATA)
   ========================================================================== */

(function () {
  'use strict';

  const D = window.UPI_DATA;
  if (!D) {
    console.error('UPI_DATA not loaded.');
    return;
  }

  // State
  const state = {
    tab: 'overview',
    month: D.months[D.months.length - 1].id, // Default to latest (Nov 2026)
    excludeOther: true,
    theme: localStorage.getItem('upi-theme') || 'light',
    sort: {
      apps: { key: 'volume', dir: 'desc' },
      mcc: { key: 'volume', dir: 'desc' },
      banks: { key: 'volume', dir: 'desc' },
    },
    search: { apps: '', mcc: '', banks: '' },
  };

  // Chart instances registry
  const charts = {};

  // Formatters
  const fmt = {
    num: (n, d = 0) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d }),
    bn: (mn, d = 2) => (mn / 1000).toFixed(d) + 'B',
    lakhCr: (cr, d = 2) => '₹' + (cr / 100000).toFixed(d) + 'L Cr',
    cr: (cr) => '₹' + Number(cr).toLocaleString('en-IN', { maximumFractionDigits: 0 }),
    rs: (v) => '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 0 }),
    pct: (p, d = 1) => Number(p).toFixed(d) + '%',
    pp: (p, d = 2) => (p >= 0 ? '+' : '') + Number(p).toFixed(d) + ' pp',
    signedPct: (p, d = 1) => (isFinite(p) ? (p >= 0 ? '+' : '') + Number(p).toFixed(d) + '%' : '—'),
  };

  // Theme tokens helper
  function getPalette() {
    const cs = getComputedStyle(document.documentElement);
    const v = (name) => cs.getPropertyValue(name).trim();
    return {
      text: v('--text'),
      textMuted: v('--text-muted'),
      textSec: v('--text-secondary'),
      border: v('--border'),
      bgElevated: v('--bg-elevated'),
      accent: v('--accent'),
      teal: v('--teal'),
      amber: v('--amber'),
      rose: v('--rose'),
      slate: v('--slate-chart'),
    };
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('upi-theme', theme);
    const moon = document.getElementById('theme-icon-moon');
    const sun = document.getElementById('theme-icon-sun');
    if (moon && sun) {
      moon.style.display = theme === 'dark' ? 'none' : 'block';
      sun.style.display = theme === 'dark' ? 'block' : 'none';
    }
    renderAll();
  }

  function destroyChart(id) {
    if (charts[id]) {
      charts[id].destroy();
      delete charts[id];
    }
  }

  function baseChartOptions(p) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: p.textSec,
            font: { family: "'Plus Jakarta Sans', sans-serif", size: 12, weight: '600' },
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 14,
          },
        },
        tooltip: {
          backgroundColor: state.theme === 'dark' ? '#1e293b' : '#0f172a',
          titleColor: '#f8fafc',
          bodyColor: '#e2e8f0',
          borderColor: 'rgba(255,255,255,0.08)',
          borderWidth: 1,
          padding: 10,
          cornerRadius: 8,
          titleFont: { family: "'Plus Jakarta Sans', sans-serif", size: 12, weight: '700' },
          bodyFont: { family: "'JetBrains Mono', monospace", size: 11.5 },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: p.textMuted,
            font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 },
          },
          border: { color: p.border },
        },
        y: {
          grid: { color: p.border, drawTicks: false },
          ticks: {
            color: p.textMuted,
            font: { family: "'JetBrains Mono', monospace", size: 11 },
            padding: 8,
          },
          border: { display: false },
        },
      },
    };
  }

  // Helper: month index & YoY/MoM lookup
  function getMonthIdx(mId) {
    return D.months.findIndex((m) => m.id === mId);
  }

  function getPrevMonth(mId) {
    const idx = getMonthIdx(mId);
    return idx > 0 ? D.months[idx - 1].id : null;
  }

  function getYoYMonth(mId) {
    const idx = getMonthIdx(mId);
    return idx >= 12 ? D.months[idx - 12].id : null;
  }

  function getAppLabel(k) {
    return D.dim_app[k] || k;
  }

  function getBankLabel(k, full = false) {
    const entry = D.dim_bank[k];
    if (!entry) return k;
    return full ? entry.full : entry.short;
  }

  function getMccLabel(k, full = false) {
    const entry = D.dim_mcc[k];
    if (!entry) return k;
    return full ? entry.full : entry.short;
  }

  // =========================================================================
  // RENDER: OVERVIEW
  // =========================================================================
  function renderOverview() {
    const p = getPalette();
    const mId = state.month;
    const mIdx = getMonthIdx(mId);
    const cur = D.monthly_summary[mIdx];
    const prev = mIdx > 0 ? D.monthly_summary[mIdx - 1] : null;
    const yoy = mIdx >= 12 ? D.monthly_summary[mIdx - 12] : null;
    const remCur = D.rem_monthly[mIdx];
    const remFirst = D.rem_monthly[0];
    const first = D.monthly_summary[0];

    // Lead copy
    const leadEl = document.getElementById('overview-lead');
    const yoyTxt = yoy ? `, up ${fmt.signedPct((cur.volume_mn / yoy.volume_mn - 1) * 100)} YoY` : '';
    leadEl.innerHTML = `<strong>${cur.label}</strong> recorded <strong>${fmt.bn(cur.volume_mn)}</strong> app transactions worth <strong>${fmt.lakhCr(cur.value_cr)}</strong>${yoyTxt}. Top-2 share (PhonePe + Google Pay) moved from <strong>${fmt.pct(first.top2_share)}</strong> to <strong>${fmt.pct(cur.top2_share)}</strong> since Oct 2025.`;

    // KPI cards
    const volDelta = yoy
      ? `<span class="delta delta-up">↑ ${fmt.signedPct((cur.volume_mn / yoy.volume_mn - 1) * 100)} YoY</span>`
      : prev
        ? `<span class="delta ${cur.volume_mn >= prev.volume_mn ? 'delta-up' : 'delta-down'}">${fmt.signedPct((cur.volume_mn / prev.volume_mn - 1) * 100)} MoM</span>`
        : '';

    const valDelta = yoy
      ? `<span class="delta delta-up">↑ ${fmt.signedPct((cur.value_cr / yoy.value_cr - 1) * 100)} YoY</span>`
      : prev
        ? `<span class="delta ${cur.value_cr >= prev.value_cr ? 'delta-up' : 'delta-down'}">${fmt.signedPct((cur.value_cr / prev.value_cr - 1) * 100)} MoM</span>`
        : '';

    const tktDiff = cur.avg_ticket - first.avg_ticket;
    const hhiDiff = cur.hhi - first.hhi;
    const top2Diff = cur.top2_share - first.top2_share;
    const bdDiff = remCur.bd_pct - remFirst.bd_pct;

    const kpis = [
      {
        label: 'App Volume',
        value: fmt.bn(cur.volume_mn, 2),
        sub: `${fmt.num(cur.volume_mn, 0)} Mn txns`,
        delta: volDelta,
      },
      {
        label: 'Transaction Value',
        value: fmt.lakhCr(cur.value_cr, 2),
        sub: `${fmt.num(cur.active_apps)} active apps`,
        delta: valDelta,
      },
      {
        label: 'Avg Ticket Size',
        value: fmt.rs(cur.avg_ticket),
        sub: 'vs Oct 2025',
        delta: `<span class="delta ${tktDiff >= 0 ? 'delta-neutral' : 'delta-warn'}">${tktDiff >= 0 ? '+' : ''}₹${Math.round(tktDiff)}</span>`,
      },
      {
        label: 'Top-2 App Share',
        value: fmt.pct(cur.top2_share, 1),
        sub: 'PhonePe + GPay',
        delta: `<span class="delta delta-up">${fmt.pp(top2Diff, 1)}</span>`,
      },
      {
        label: 'HHI Concentration',
        value: fmt.num(cur.hhi, 0),
        sub: 'vs Oct 2025',
        delta: `<span class="delta delta-up">${hhiDiff > 0 ? '+' : ''}${Math.round(hhiDiff)} pts</span>`,
      },
      {
        label: 'Remitter Approval',
        value: fmt.pct(remCur.approval_pct, 2),
        sub: `TD: ${fmt.pct(remCur.td_pct, 2)}`,
        delta: `<span class="delta ${bdDiff > 1 ? 'delta-warn' : 'delta-neutral'}">BD ${fmt.pp(bdDiff, 1)}</span>`,
      },
    ];

    document.getElementById('overview-kpis').innerHTML = kpis
      .map(
        (k) => `
      <div class="kpi-card">
        <div class="kpi-label">${k.label}</div>
        <div class="kpi-value">${k.value}</div>
        <div class="kpi-foot"><span>${k.sub}</span>${k.delta}</div>
      </div>`
      )
      .join('');

    // Charts
    const labels = D.months.map((m) => m.label);

    // 1. Volume & Value dual-axis
    destroyChart('overview-volval');
    const opt1 = baseChartOptions(p);
    opt1.scales.y = {
      ...opt1.scales.y,
      title: { display: true, text: 'Volume (Bn)', color: p.textMuted, font: { size: 11 } },
      suggestedMin: 16,
    };
    opt1.scales.y1 = {
      position: 'right',
      grid: { drawOnChartArea: false },
      ticks: { color: p.teal, font: { family: "'JetBrains Mono', monospace", size: 11 } },
      border: { display: false },
      title: { display: true, text: 'Value (₹L Cr)', color: p.teal, font: { size: 11 } },
      suggestedMin: 22,
    };
    charts['overview-volval'] = new Chart(document.getElementById('chart-overview-volval'), {
      data: {
        labels,
        datasets: [
          {
            type: 'bar',
            label: 'Volume (Bn txns)',
            data: D.monthly_summary.map((x) => +(x.volume_mn / 1000).toFixed(2)),
            backgroundColor: D.months.map((m) => (m.id === mId ? p.accent : p.accent + '66')),
            borderRadius: 5,
            yAxisID: 'y',
            order: 2,
          },
          {
            type: 'line',
            label: 'Value (₹L Cr)',
            data: D.monthly_summary.map((x) => +(x.value_cr / 100000).toFixed(2)),
            borderColor: p.teal,
            backgroundColor: p.teal,
            borderWidth: 2.5,
            pointRadius: 3,
            pointHoverRadius: 5,
            tension: 0.3,
            yAxisID: 'y1',
            order: 1,
          },
        ],
      },
      options: opt1,
    });

    // 2. HHI & Top-2 Share
    destroyChart('overview-hhi');
    const opt2 = baseChartOptions(p);
    opt2.scales.y = {
      ...opt2.scales.y,
      title: { display: true, text: 'HHI Score', color: p.textMuted, font: { size: 11 } },
      suggestedMin: 3000,
      suggestedMax: 3600,
    };
    opt2.scales.y1 = {
      position: 'right',
      grid: { drawOnChartArea: false },
      ticks: { color: p.amber, font: { family: "'JetBrains Mono', monospace", size: 11 }, callback: (v) => v + '%' },
      border: { display: false },
      suggestedMin: 74,
      suggestedMax: 84,
    };
    charts['overview-hhi'] = new Chart(document.getElementById('chart-overview-hhi'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'HHI Index',
            data: D.monthly_summary.map((x) => x.hhi),
            borderColor: p.accent,
            backgroundColor: p.accent + '18',
            fill: true,
            borderWidth: 2.5,
            pointRadius: 2.5,
            tension: 0.25,
            yAxisID: 'y',
          },
          {
            label: 'Top-2 Share (%)',
            data: D.monthly_summary.map((x) => x.top2_share),
            borderColor: p.amber,
            borderDash: [4, 4],
            borderWidth: 2,
            pointRadius: 2.5,
            tension: 0.25,
            yAxisID: 'y1',
          },
        ],
      },
      options: opt2,
    });

    // 3. Avg ticket size
    destroyChart('overview-ticket');
    const opt3 = baseChartOptions(p);
    opt3.scales.y.ticks.callback = (v) => '₹' + v;
    opt3.scales.y.suggestedMin = 1180;
    opt3.scales.y.suggestedMax = 1360;
    charts['overview-ticket'] = new Chart(document.getElementById('chart-overview-ticket'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Avg Ticket Size (₹)',
            data: D.monthly_summary.map((x) => x.avg_ticket),
            borderColor: p.teal,
            backgroundColor: p.teal + '18',
            fill: true,
            borderWidth: 2.5,
            pointRadius: 3,
            tension: 0.3,
          },
        ],
      },
      options: opt3,
    });

    // 4. Decline Mix
    destroyChart('overview-declines');
    const opt4 = baseChartOptions(p);
    opt4.scales.y.ticks.callback = (v) => v + '%';
    opt4.scales.y.stacked = true;
    opt4.scales.x.stacked = true;
    charts['overview-declines'] = new Chart(document.getElementById('chart-overview-declines'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Business Decline (%)',
            data: D.rem_monthly.map((x) => x.bd_pct),
            backgroundColor: p.amber + 'cc',
            borderRadius: { bottomLeft: 3, bottomRight: 3 },
          },
          {
            label: 'Technical Decline (%)',
            data: D.rem_monthly.map((x) => x.td_pct),
            backgroundColor: p.rose,
            borderRadius: { topLeft: 3, topRight: 3 },
          },
        ],
      },
      options: opt4,
    });

    // Key insights cards
    const insights = [
      {
        tag: 'Scale & Habit',
        cls: '',
        title: 'Peak volume reached 25.3B in Oct 2026',
        body: 'Monthly transactions grew +22.2% YoY in Nov 2026 while average ticket fell from ₹1,332 to ₹1,268 — showing deeper daily micro-payment penetration.',
      },
      {
        tag: 'De-Concentration',
        cls: 'teal',
        title: 'Duopoly fell 4.9 pp in 14 months',
        body: 'PhonePe + Google Pay share narrowed from 81.9% to 77.0%, pushing HHI down 327 points (3,485 → 3,158) across 14 straight months.',
      },
      {
        tag: 'Challenger Surge',
        cls: '',
        title: 'Navi doubled share to 5.54%',
        body: 'Slice SFB (+222% YoY), WhatsApp (+149%), Navi (+124%), and BHIM (+91%) led growth. CRED (-7%) was the lone declining top-15 player but holds the highest ticket (₹4,223).',
      },
      {
        tag: 'Reliability Signal',
        cls: 'amber',
        title: '97.6% of declines are Business, not Tech',
        body: 'Technical declines stayed tightly controlled at 0.27% in Nov 2026, while Business Declines climbed +351 bps (7.62% → 11.13%), driven largely by payments & PSU banks.',
      },
    ];
    document.getElementById('overview-insights').innerHTML = insights
      .map(
        (i) => `
      <div class="insight-card">
        <span class="insight-tag ${i.cls}">${i.tag}</span>
        <h4>${i.title}</h4>
        <p>${i.body}</p>
      </div>`
      )
      .join('');
  }

  // =========================================================================
  // RENDER: APPS & COMPETITION
  // =========================================================================
  function getAppsRows(mId) {
    const curRows = D.apps_by_month[mId] || [];
    const totCur = curRows.reduce((s, r) => s + r.v, 0) || 1;
    const octRows = D.apps_by_month['2025-10-01'] || [];
    const totOct = octRows.reduce((s, r) => s + r.v, 0) || 1;
    const octMap = Object.fromEntries(octRows.map((r) => [r.k, r.v / totOct * 100]));

    const yoyId = getYoYMonth(mId);
    const yoyRows = yoyId ? D.apps_by_month[yoyId] || [] : [];
    const yoyMap = Object.fromEntries(yoyRows.map((r) => [r.k, r.v]));

    return curRows.map((r) => {
      const share = (r.v / totCur) * 100;
      const octShare = octMap[r.k] || 0;
      const yoyVal = yoyMap[r.k];
      return {
        key: r.k,
        name: getAppLabel(r.k),
        volume: r.v,
        value: r.val,
        share,
        deltaShare: share - octShare,
        ticket: r.v > 0 ? (r.val * 10) / r.v : 0,
        yoy: yoyVal && yoyVal > 0 ? (r.v / yoyVal - 1) * 100 : null,
      };
    });
  }

  function renderApps() {
    const p = getPalette();
    const mId = state.month;
    const rows = getAppsRows(mId);
    const labels = D.months.map((m) => m.label);

    // 1. Stacked area share trajectory (PhonePe, GPay, Paytm, Navi, super.money, Others)
    const tracked = [
      { key: 'phonepe', label: 'PhonePe', color: p.accent },
      { key: 'googlepay', label: 'Google Pay', color: p.teal },
      { key: 'paytm', label: 'Paytm', color: p.amber },
      { key: 'navi', label: 'Navi', color: p.rose },
      { key: 'supermoney', label: 'super.money', color: '#7c3aed' },
    ];
    const series = tracked.map((t) => ({
      label: t.label,
      borderColor: t.color,
      backgroundColor: t.color + 'cc',
      fill: true,
      pointRadius: 0,
      borderWidth: 1,
      tension: 0.25,
      data: D.months.map((m) => {
        const mr = D.apps_by_month[m.id] || [];
        const tot = mr.reduce((s, x) => s + x.v, 0) || 1;
        const found = mr.find((x) => x.k === t.key);
        return found ? +((found.v / tot) * 100).toFixed(2) : 0;
      }),
    }));
    series.push({
      label: 'All Other Apps',
      borderColor: p.slate,
      backgroundColor: p.slate + '55',
      fill: true,
      pointRadius: 0,
      borderWidth: 1,
      tension: 0.25,
      data: D.months.map((m, idx) => {
        const sumTop = series.reduce((s, ds) => s + ds.data[idx], 0);
        return +(Math.max(0, 100 - sumTop)).toFixed(2);
      }),
    });

    destroyChart('apps-share');
    const optShare = baseChartOptions(p);
    optShare.scales.y.stacked = true;
    optShare.scales.y.max = 100;
    optShare.scales.y.ticks.callback = (v) => v + '%';
    optShare.scales.x.stacked = true;
    charts['apps-share'] = new Chart(document.getElementById('chart-apps-share'), {
      type: 'line',
      data: { labels, datasets: series },
      options: optShare,
    });

    // 2. Share shift horizontal bar (Top 12 by volume)
    const top12 = [...rows].sort((a, b) => b.volume - a.volume).slice(0, 12);
    const shiftSorted = [...top12].sort((a, b) => b.deltaShare - a.deltaShare);
    destroyChart('apps-shift');
    const optShift = baseChartOptions(p);
    optShift.indexAxis = 'y';
    optShift.plugins.legend.display = false;
    optShift.scales.x = {
      grid: { color: p.border },
      ticks: { color: p.textMuted, font: { family: "'JetBrains Mono', monospace", size: 11 }, callback: (v) => (v > 0 ? '+' : '') + v + 'pp' },
      border: { display: false },
    };
    optShift.scales.y = {
      grid: { display: false },
      ticks: { color: p.textSec, font: { family: "'Plus Jakarta Sans', sans-serif", size: 11.5, weight: '600' } },
      border: { display: false },
    };
    charts['apps-shift'] = new Chart(document.getElementById('chart-apps-shift'), {
      type: 'bar',
      data: {
        labels: shiftSorted.map((r) => r.name),
        datasets: [
          {
            label: 'Share Shift (pp)',
            data: shiftSorted.map((r) => +r.deltaShare.toFixed(2)),
            backgroundColor: shiftSorted.map((r) => (r.deltaShare >= 0 ? p.teal : p.rose)),
            borderRadius: 4,
          },
        ],
      },
      options: optShift,
    });

    // 3. Bubble chart: Volume vs Ticket Size (Top 18 apps)
    const top18 = [...rows].sort((a, b) => b.volume - a.volume).slice(0, 18);
    const maxVal = Math.max(...top18.map((r) => r.value), 1);
    destroyChart('apps-bubble');
    charts['apps-bubble'] = new Chart(document.getElementById('chart-apps-bubble'), {
      type: 'bubble',
      data: {
        datasets: [
          {
            label: 'UPI Apps',
            data: top18.map((r) => ({
              x: r.volume,
              y: Math.round(r.ticket),
              r: Math.max(5, Math.sqrt(r.value / maxVal) * 34),
              name: r.name,
              value: r.value,
              share: r.share,
            })),
            backgroundColor: top18.map((r, i) =>
              i < 2 ? p.accent + 'aa' : r.ticket > 2000 ? p.amber + 'bb' : p.teal + 'bb'
            ),
            borderColor: top18.map((r, i) =>
              i < 2 ? p.accent : r.ticket > 2000 ? p.amber : p.teal
            ),
            borderWidth: 1.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: state.theme === 'dark' ? '#1e293b' : '#0f172a',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                const d = ctx.raw;
                return [
                  d.name,
                  `Volume: ${fmt.num(d.x, 1)} Mn (${fmt.pct(d.share, 2)})`,
                  `Avg Ticket: ${fmt.rs(d.y)}`,
                  `Value: ${fmt.cr(d.value)} Cr`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            type: 'logarithmic',
            title: { display: true, text: 'Transaction Volume (Mn, log scale)', color: p.textMuted, font: { size: 11.5 } },
            grid: { color: p.border },
            ticks: {
              color: p.textMuted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
              callback: (v) => ([50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].includes(v) ? v.toLocaleString('en-IN') : ''),
            },
          },
          y: {
            title: { display: true, text: 'Average Ticket Size (₹)', color: p.textMuted, font: { size: 11.5 } },
            grid: { color: p.border },
            ticks: { color: p.textMuted, font: { family: "'JetBrains Mono', monospace", size: 11 }, callback: (v) => '₹' + v },
            suggestedMin: 0,
          },
        },
      },
    });

    // Leaderboard Table
    renderAppsTable(rows);
  }

  function renderAppsTable(preloadedRows) {
    const rows = preloadedRows || getAppsRows(state.month);
    const q = state.search.apps.trim().toLowerCase();
    const { key, dir } = state.sort.apps;
    const filtered = rows
      .filter((r) => !q || r.name.toLowerCase().includes(q))
      .sort((a, b) => {
        const av = a[key] ?? -Infinity;
        const bv = b[key] ?? -Infinity;
        if (typeof av === 'string') return dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
        return dir === 'asc' ? av - bv : bv - av;
      })
      .slice(0, 40);

    const tbody = document.querySelector('#table-apps tbody');
    tbody.innerHTML = filtered
      .map(
        (r) => `
      <tr>
        <td class="left">${r.name}</td>
        <td class="mono">${fmt.num(r.volume, 1)}</td>
        <td class="mono">${fmt.pct(r.share, 2)}</td>
        <td><span class="delta ${r.deltaShare > 0.01 ? 'delta-up' : r.deltaShare < -0.01 ? 'delta-down' : 'delta-neutral'}">${fmt.pp(r.deltaShare, 2)}</span></td>
        <td class="mono">${fmt.num(r.value, 0)}</td>
        <td class="mono">${fmt.rs(r.ticket)}</td>
        <td class="mono">${r.yoy === null ? '—' : `<span class="delta ${r.yoy >= 0 ? 'delta-up' : 'delta-down'}">${fmt.signedPct(r.yoy, 1)}</span>`}</td>
      </tr>`
      )
      .join('');
    updateSortHeaders('table-apps', key, dir);
  }

  // =========================================================================
  // RENDER: MERCHANT CATEGORIES (MCC)
  // =========================================================================
  function getMccRows(mId) {
    let raw = D.mcc_by_month[mId] || [];
    const totVolAll = raw.reduce((s, r) => s + r.v, 0) || 1;
    const totValAll = raw.reduce((s, r) => s + r.val, 0) || 1;
    if (state.excludeOther) {
      raw = raw.filter((r) => r.k !== 'OTHR');
    }
    return raw.map((r) => ({
      code: r.k,
      name: getMccLabel(r.k, false),
      fullName: getMccLabel(r.k, true),
      volume: r.v,
      value: r.val,
      volShare: (r.v / totVolAll) * 100,
      valShare: (r.val / totValAll) * 100,
      ticket: r.v > 0 ? (r.val * 10) / r.v : 0,
    }));
  }

  function renderMcc() {
    const p = getPalette();
    const rows = getMccRows(state.month);

    const topVol = [...rows].sort((a, b) => b.volume - a.volume).slice(0, 12);
    const topVal = [...rows].sort((a, b) => b.value - a.value).slice(0, 12);

    // 1. Volume Bar
    destroyChart('mcc-vol');
    const optVol = baseChartOptions(p);
    optVol.indexAxis = 'y';
    optVol.plugins.legend.display = false;
    optVol.scales.x = {
      grid: { color: p.border },
      ticks: { color: p.textMuted, font: { family: "'JetBrains Mono', monospace", size: 11 } },
      border: { display: false },
    };
    optVol.scales.y = {
      grid: { display: false },
      ticks: { color: p.textSec, font: { family: "'Plus Jakarta Sans', sans-serif", size: 11.5, weight: '500' } },
      border: { display: false },
    };
    charts['mcc-vol'] = new Chart(document.getElementById('chart-mcc-vol'), {
      type: 'bar',
      data: {
        labels: topVol.map((r) => r.name),
        datasets: [{ label: 'Volume (Mn)', data: topVol.map((r) => r.volume), backgroundColor: p.accent, borderRadius: 4 }],
      },
      options: optVol,
    });

    // 2. Value Bar
    destroyChart('mcc-val');
    const optVal = baseChartOptions(p);
    optVal.indexAxis = 'y';
    optVal.plugins.legend.display = false;
    optVal.scales.x = {
      grid: { color: p.border },
      ticks: { color: p.textMuted, font: { family: "'JetBrains Mono', monospace", size: 11 }, callback: (v) => '₹' + v + 'L' },
      border: { display: false },
    };
    optVal.scales.y = {
      grid: { display: false },
      ticks: { color: p.textSec, font: { family: "'Plus Jakarta Sans', sans-serif", size: 11.5, weight: '500' } },
      border: { display: false },
    };
    charts['mcc-val'] = new Chart(document.getElementById('chart-mcc-val'), {
      type: 'bar',
      data: {
        labels: topVal.map((r) => r.name),
        datasets: [
          {
            label: 'Value (₹ Lakh Cr)',
            data: topVal.map((r) => +(r.value / 100000).toFixed(3)),
            backgroundColor: p.teal,
            borderRadius: 4,
          },
        ],
      },
      options: optVal,
    });

    // 3. Scatter matrix
    const maxVal = Math.max(...rows.map((r) => r.value), 1);
    destroyChart('mcc-scatter');
    charts['mcc-scatter'] = new Chart(document.getElementById('chart-mcc-scatter'), {
      type: 'bubble',
      data: {
        datasets: [
          {
            label: 'MCC',
            data: rows.map((r) => ({
              x: r.volume,
              y: Math.round(r.ticket),
              r: Math.max(5, Math.sqrt(r.value / maxVal) * 30),
              name: r.fullName,
              code: r.code,
              val: r.value,
            })),
            backgroundColor: rows.map((r) => (r.ticket >= 1500 ? p.amber + 'bb' : p.accent + '99')),
            borderColor: rows.map((r) => (r.ticket >= 1500 ? p.amber : p.accent)),
            borderWidth: 1.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: state.theme === 'dark' ? '#1e293b' : '#0f172a',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                const d = ctx.raw;
                return [
                  `${d.code} · ${d.name}`,
                  `Volume: ${fmt.num(d.x, 1)} Mn`,
                  `Avg Ticket: ${fmt.rs(d.y)}`,
                  `Value: ${fmt.cr(d.val)} Cr`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            type: 'logarithmic',
            title: { display: true, text: 'Transaction Volume (Mn, log scale)', color: p.textMuted, font: { size: 11.5 } },
            grid: { color: p.border },
            ticks: { color: p.textMuted, font: { family: "'JetBrains Mono', monospace", size: 11 } },
          },
          y: {
            type: 'logarithmic',
            title: { display: true, text: 'Average Ticket Size (₹, log scale)', color: p.textMuted, font: { size: 11.5 } },
            grid: { color: p.border },
            ticks: { color: p.textMuted, font: { family: "'JetBrains Mono', monospace", size: 11 }, callback: (v) => '₹' + v },
          },
        },
      },
    });

    renderMccTable(rows);
  }

  function renderMccTable(preloadedRows) {
    const rows = preloadedRows || getMccRows(state.month);
    const q = state.search.mcc.trim().toLowerCase();
    const { key, dir } = state.sort.mcc;
    const filtered = rows
      .filter((r) => !q || r.fullName.toLowerCase().includes(q) || r.code.toLowerCase().includes(q))
      .sort((a, b) => {
        const av = a[key];
        const bv = b[key];
        if (typeof av === 'string') return dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
        return dir === 'asc' ? av - bv : bv - av;
      });

    const tbody = document.querySelector('#table-mcc tbody');
    tbody.innerHTML = filtered
      .map(
        (r) => `
      <tr>
        <td class="left" title="${r.fullName}"><span class="sub-code">${r.code}</span>${r.name}</td>
        <td class="mono">${fmt.num(r.volume, 1)}</td>
        <td class="mono">${fmt.pct(r.volShare, 2)}</td>
        <td class="mono">${fmt.num(r.value, 0)}</td>
        <td class="mono">${fmt.pct(r.valShare, 2)}</td>
        <td class="mono">${fmt.rs(r.ticket)}</td>
      </tr>`
      )
      .join('');
    updateSortHeaders('table-mcc', key, dir);
  }

  // =========================================================================
  // RENDER: REMITTER BANKS
  // =========================================================================
  function getBanksRows(mId) {
    const raw = D.rem_by_month[mId] || [];
    return raw.map((r) => {
      const approval = r.v > 0 ? (r.a / r.v) * 100 : 0;
      const bd = r.v > 0 ? (r.bd / r.v) * 100 : 0;
      const td = r.v > 0 ? (r.td / r.v) * 100 : 0;
      let status = 'Standard';
      let badge = 'badge-mid';
      if (approval >= 92) {
        status = 'Leader';
        badge = 'badge-good';
      } else if (approval < 85) {
        status = 'High BD';
        badge = 'badge-risk';
      } else if (approval < 88.5) {
        status = 'Watch';
        badge = 'badge-warn';
      }
      return {
        key: r.k,
        name: getBankLabel(r.k, false),
        fullName: getBankLabel(r.k, true),
        volume: r.v,
        approval,
        bd,
        td,
        status,
        badge,
      };
    });
  }

  function renderBanks() {
    const p = getPalette();
    const rows = getBanksRows(state.month);
    const top12 = [...rows].sort((a, b) => b.volume - a.volume).slice(0, 12);

    // 1. Stacked Decline Composition
    destroyChart('banks-declines');
    const sortedByDecline = [...top12].sort((a, b) => b.bd + b.td - (a.bd + a.td));
    const optDec = baseChartOptions(p);
    optDec.indexAxis = 'y';
    optDec.scales.x = {
      stacked: true,
      grid: { color: p.border },
      ticks: { color: p.textMuted, font: { family: "'JetBrains Mono', monospace", size: 11 }, callback: (v) => v + '%' },
      border: { display: false },
    };
    optDec.scales.y = {
      stacked: true,
      grid: { display: false },
      ticks: { color: p.textSec, font: { family: "'Plus Jakarta Sans', sans-serif", size: 11.5, weight: '500' } },
      border: { display: false },
    };
    charts['banks-declines'] = new Chart(document.getElementById('chart-banks-declines'), {
      type: 'bar',
      data: {
        labels: sortedByDecline.map((r) => r.name),
        datasets: [
          {
            label: 'Business Decline %',
            data: sortedByDecline.map((r) => +r.bd.toFixed(2)),
            backgroundColor: p.amber,
            borderRadius: 2,
          },
          {
            label: 'Technical Decline %',
            data: sortedByDecline.map((r) => +r.td.toFixed(2)),
            backgroundColor: p.rose,
            borderRadius: 2,
          },
        ],
      },
      options: optDec,
    });

    // 2. Scatter: Scale vs Approval Rate (Top 25 banks)
    const top25 = [...rows].sort((a, b) => b.volume - a.volume).slice(0, 25);
    destroyChart('banks-scatter');
    charts['banks-scatter'] = new Chart(document.getElementById('chart-banks-scatter'), {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Banks',
            data: top25.map((r) => ({
              x: r.volume,
              y: +r.approval.toFixed(2),
              name: r.fullName,
              bd: r.bd,
              td: r.td,
            })),
            backgroundColor: top25.map((r) =>
              r.approval >= 92 ? p.teal : r.approval < 85 ? p.rose : p.accent
            ),
            pointRadius: 7,
            pointHoverRadius: 10,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: state.theme === 'dark' ? '#1e293b' : '#0f172a',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                const d = ctx.raw;
                return [
                  d.name,
                  `Volume: ${fmt.num(d.x, 1)} Mn`,
                  `Approval: ${fmt.pct(d.y, 2)}`,
                  `BD: ${fmt.pct(d.bd, 2)} | TD: ${fmt.pct(d.td, 2)}`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            type: 'logarithmic',
            title: { display: true, text: 'Monthly Volume (Mn, log scale)', color: p.textMuted, font: { size: 11.5 } },
            grid: { color: p.border },
            ticks: {
              color: p.textMuted,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
              callback: (v) => ([100, 200, 500, 1000, 2000, 5000, 10000].includes(v) ? v.toLocaleString('en-IN') : ''),
            },
          },
          y: {
            title: { display: true, text: 'Approval Rate (%)', color: p.textMuted, font: { size: 11.5 } },
            grid: { color: p.border },
            ticks: { color: p.textMuted, font: { family: "'JetBrains Mono', monospace", size: 11 }, callback: (v) => v + '%' },
          },
        },
      },
    });

    renderBanksTable(rows);
  }

  function renderBanksTable(preloadedRows) {
    const rows = preloadedRows || getBanksRows(state.month);
    const q = state.search.banks.trim().toLowerCase();
    const { key, dir } = state.sort.banks;
    const filtered = rows
      .filter((r) => !q || r.fullName.toLowerCase().includes(q))
      .sort((a, b) => {
        const av = a[key];
        const bv = b[key];
        if (typeof av === 'string') return dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
        return dir === 'asc' ? av - bv : bv - av;
      });

    const tbody = document.querySelector('#table-banks tbody');
    tbody.innerHTML = filtered
      .map(
        (r) => `
      <tr>
        <td class="left" title="${r.fullName}">${r.name}</td>
        <td class="mono">${fmt.num(r.volume, 1)}</td>
        <td class="mono">${fmt.pct(r.approval, 2)}</td>
        <td class="mono">${fmt.pct(r.bd, 2)}</td>
        <td class="mono">${fmt.pct(r.td, 2)}</td>
        <td><span class="badge ${r.badge}">${r.status}</span></td>
      </tr>`
      )
      .join('');
    updateSortHeaders('table-banks', key, dir);
  }

  // =========================================================================
  // RENDER: METHODOLOGY / DQ LOG
  // =========================================================================
  function renderMethodology() {
    const tbody = document.querySelector('#table-dq tbody');
    tbody.innerHTML = D.dq_log
      .map(
        (r) => `
      <tr>
        <td class="left"><span class="sub-code">${r.dataset}</span></td>
        <td class="left mono">${r.month}</td>
        <td class="left">${r.issue}</td>
        <td class="mono">${r.rows}</td>
      </tr>`
      )
      .join('');
  }

  function updateSortHeaders(tableId, key, dir) {
    document.querySelectorAll(`#${tableId} thead th[data-sort]`).forEach((th) => {
      const k = th.getAttribute('data-sort');
      th.classList.toggle('sorted', k === key);
      let arrow = th.querySelector('.sort-arrow');
      if (!arrow) {
        arrow = document.createElement('span');
        arrow.className = 'sort-arrow';
        th.appendChild(arrow);
      }
      arrow.textContent = k === key ? (dir === 'asc' ? '▲' : '▼') : '↕';
    });
  }

  // CSV Export for current active tab & snapshot
  function exportCurrentCSV() {
    let csv = '';
    let filename = `upi_${state.tab}_${state.month}.csv`;
    if (state.tab === 'apps') {
      const rows = getAppsRows(state.month).sort((a, b) => b.volume - a.volume);
      csv = 'App,Volume_Mn,Share_Pct,Delta_Oct25_pp,Value_Cr,Avg_Ticket_Rs,YoY_Pct\n' +
        rows.map((r) => `"${r.name}",${r.volume},${r.share.toFixed(2)},${r.deltaShare.toFixed(2)},${r.value},${r.ticket.toFixed(1)},${r.yoy !== null ? r.yoy.toFixed(2) : ''}`).join('\n');
    } else if (state.tab === 'mcc') {
      const rows = getMccRows(state.month).sort((a, b) => b.volume - a.volume);
      csv = 'MCC,Category,Volume_Mn,Vol_Share_Pct,Value_Cr,Val_Share_Pct,Avg_Ticket_Rs\n' +
        rows.map((r) => `${r.code},"${r.fullName}",${r.volume},${r.volShare.toFixed(2)},${r.value},${r.valShare.toFixed(2)},${r.ticket.toFixed(1)}`).join('\n');
    } else if (state.tab === 'banks') {
      const rows = getBanksRows(state.month).sort((a, b) => b.volume - a.volume);
      csv = 'Bank,Volume_Mn,Approval_Pct,Business_Decline_Pct,Tech_Decline_Pct,Tier\n' +
        rows.map((r) => `"${r.fullName}",${r.volume},${r.approval.toFixed(2)},${r.bd.toFixed(2)},${r.td.toFixed(2)},${r.status}`).join('\n');
    } else {
      filename = `upi_monthly_summary.csv`;
      csv = 'Month,Volume_Mn,Value_Cr,Avg_Ticket_Rs,Active_Apps,HHI,Top2_Share_Pct,Approval_Pct,BD_Pct,TD_Pct\n' +
        D.monthly_summary.map((x, i) => {
          const r = D.rem_monthly[i];
          return `${x.month},${x.volume_mn},${x.value_cr},${x.avg_ticket},${x.active_apps},${x.hhi},${x.top2_share},${r.approval_pct},${r.bd_pct},${r.td_pct}`;
        }).join('\n');
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function renderAll() {
    if (state.tab === 'overview') renderOverview();
    if (state.tab === 'apps') renderApps();
    if (state.tab === 'mcc') renderMcc();
    if (state.tab === 'banks') renderBanks();
    if (state.tab === 'methodology') renderMethodology();
  }

  // Initialization
  function init() {
    // Populate month dropdown (newest first)
    const sel = document.getElementById('month-select');
    sel.innerHTML = [...D.months]
      .reverse()
      .map((m) => `<option value="${m.id}" ${m.id === state.month ? 'selected' : ''}>${m.label}</option>`)
      .join('');
    sel.addEventListener('change', (e) => {
      state.month = e.target.value;
      renderAll();
    });

    document.getElementById('header-period').textContent = D.meta.period;

    // Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        state.tab = target;
        document.querySelectorAll('.tab-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
        });
        document.querySelectorAll('.tab-panel').forEach((panel) => {
          panel.classList.toggle('active', panel.id === `panel-${target}`);
        });
        renderAll();
      });
    });

    // Exclude Others toggle
    document.getElementById('mcc-exclude-other').addEventListener('change', (e) => {
      state.excludeOther = e.target.checked;
      renderMcc();
    });

    // Searches
    document.getElementById('apps-search').addEventListener('input', (e) => {
      state.search.apps = e.target.value;
      renderAppsTable();
    });
    document.getElementById('mcc-search').addEventListener('input', (e) => {
      state.search.mcc = e.target.value;
      renderMccTable();
    });
    document.getElementById('banks-search').addEventListener('input', (e) => {
      state.search.banks = e.target.value;
      renderBanksTable();
    });

    // Sorting
    ['apps', 'mcc', 'banks'].forEach((t) => {
      document.querySelectorAll(`#table-${t} thead th[data-sort]`).forEach((th) => {
        th.addEventListener('click', () => {
          const k = th.getAttribute('data-sort');
          const cur = state.sort[t];
          if (cur.key === k) {
            cur.dir = cur.dir === 'desc' ? 'asc' : 'desc';
          } else {
            cur.key = k;
            cur.dir = k === 'name' || k === 'status' ? 'asc' : 'desc';
          }
          if (t === 'apps') renderAppsTable();
          if (t === 'mcc') renderMccTable();
          if (t === 'banks') renderBanksTable();
        });
      });
    });

    // Theme & export
    document.getElementById('theme-toggle').addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });
    document.getElementById('export-btn').addEventListener('click', exportCurrentCSV);

    // First render
    applyTheme(state.theme);
    renderMethodology();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
