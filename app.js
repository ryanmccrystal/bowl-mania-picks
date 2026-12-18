(async function () {
  const $ = (id) => document.getElementById(id);
  const head = $('table-head');
  const body = $('table-body');
  const search = $('search-input');
  let data;
  let sort = { key: null, direction: 'desc' };

  try {
    const response = await fetch('data/data.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Could not load data (${response.status})`);
    data = await response.json();
  } catch (error) {
    body.innerHTML = `<tr><td class="empty-state">Unable to load the picks data. ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  document.title = data.groupName || 'Bowl Mania Picks';
  $('entry-count').textContent = `${data.entries.length} entries · ${data.games.length} games`;
  $('last-updated').textContent = `Updated ${formatDate(data.updatedAt)}`;

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function formatDate(value) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? 'date unavailable' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function buildHeader() {
    const mainRow = document.createElement('tr');
    const nameHeader = document.createElement('th');
    nameHeader.className = 'name-col';
    nameHeader.rowSpan = 3;
    nameHeader.textContent = 'Participant / Entry';
    mainRow.appendChild(nameHeader);

    const scoreHeader = document.createElement('th');
    scoreHeader.className = 'sortable';
    scoreHeader.rowSpan = 3;
    scoreHeader.dataset.sort = '__score';
    scoreHeader.innerHTML = `Overall<br>Score<span class="sort-indicator">${sort.key === '__score' ? (sort.direction === 'desc' ? '▼' : '▲') : ''}</span>`;
    mainRow.appendChild(scoreHeader);

    const recordHeader = document.createElement('th');
    recordHeader.rowSpan = 3;
    recordHeader.textContent = 'Record';
    mainRow.appendChild(recordHeader);

    const teamOneRow = document.createElement('tr');
    teamOneRow.className = 'team-summary-row';
    const teamTwoRow = document.createElement('tr');
    teamTwoRow.className = 'team-summary-row';

    data.games.forEach(game => {
      const th = document.createElement('th');
      th.className = 'sortable game-header';
      th.dataset.sort = game.id;
      const label = game.label.replace(' vs ', ' vs. ');
      const indicator = sort.key === game.id ? (sort.direction === 'desc' ? '▼' : '▲') : '';
      th.innerHTML = `<span class="game-name">${escapeHtml(label)}</span><span class="sort-indicator">${indicator}</span>`;
      th.title = `Sort entries by confidence points for ${label}`;
      mainRow.appendChild(th);

      const summaries = game.teams.map(team => {
        const outcomeIds = new Set(team.outcomeIds || []);
        const confidenceValues = [];
        let count = 0;
        data.entries.forEach(entry => {
          const pick = entry.picks?.[game.id];
          if (pick && outcomeIds.has(pick.outcomeId)) {
            count += 1;
            const confidence = Number(pick.confidence);
            if (pick.confidence !== null && pick.confidence !== undefined && Number.isFinite(confidence)) {
              confidenceValues.push(confidence);
            }
          }
        });
        const average = confidenceValues.length
          ? (confidenceValues.reduce((total, value) => total + value, 0) / confidenceValues.length).toFixed(1)
          : '—';
        return { abbr: team.abbr || team.name, count, average };
      });

      [teamOneRow, teamTwoRow].forEach((summaryRow, index) => {
        const summaryCell = document.createElement('th');
        summaryCell.className = 'team-summary';
        const summary = summaries[index];
        summaryCell.textContent = summary
          ? `${summary.abbr} (${summary.count}), ${summary.average}`
          : '—';
        summaryCell.title = summary
          ? `${summary.count} entries picked ${summary.abbr}; average confidence ${summary.average}`
          : 'Team pick summary unavailable';
        summaryRow.appendChild(summaryCell);
      });
    });

    head.replaceChildren(mainRow, teamOneRow, teamTwoRow);
    head.querySelectorAll('[data-sort]').forEach(th => th.addEventListener('click', () => {
      const key = th.dataset.sort;
      sort = { key, direction: sort.key === key && sort.direction === 'desc' ? 'asc' : 'desc' };
      buildHeader(); render();
    }));
  }
  function getPick(entry, game) {
    const pick = entry.picks?.[game.id];
    if (!pick || !pick.outcomeId) return null;
    const outcome = game.outcomes?.[pick.outcomeId];
    if (!outcome) return null;
    return { ...outcome, confidence: pick.confidence, result: pick.result };
  }
  function render() {
    const query = search.value.trim().toLowerCase();
    let entries = data.entries.filter(entry => `${entry.entryName} ${entry.participant}`.toLowerCase().includes(query));
    if (sort.key === '__score') {
      entries.sort((a,b) => (Number(b.score)||0) - (Number(a.score)||0));
      if (sort.direction === 'asc') entries.reverse();
    } else if (sort.key) {
      const game = data.games.find(g => g.id === sort.key);
      entries.sort((a,b) => {
        const av = getPick(a, game)?.confidence;
        const bv = getPick(b, game)?.confidence;
        if (av == null && bv == null) return a.entryName.localeCompare(b.entryName);
        if (av == null) return 1;
        if (bv == null) return -1;
        return sort.direction === 'desc' ? bv-av : av-bv;
      });
    }
    const fragment = document.createDocumentFragment();
    entries.forEach(entry => {
      const tr = document.createElement('tr');
      const name = document.createElement('td');
      name.className = 'name-col';
      name.innerHTML = `<span class="name-main" title="${escapeHtml(entry.entryName)}">${escapeHtml(entry.entryName)}</span><span class="name-sub" title="${escapeHtml(entry.participant)}">${escapeHtml(entry.participant)}</span>`;
      tr.appendChild(name);
      const score = document.createElement('td'); score.className = 'score-cell'; score.textContent = Number(entry.score || 0).toLocaleString(); tr.appendChild(score);
      const record = document.createElement('td'); record.className = 'record-cell'; record.textContent = `${entry.wins ?? 0}-${entry.losses ?? 0}`; tr.appendChild(record);
      data.games.forEach(game => {
        const td = document.createElement('td');
        const pick = getPick(entry, game);
        if (!pick) { td.className = 'pick-cell missing'; td.textContent = '—'; }
        else {
          td.className = 'pick-cell';
          if (pick.result === 'CORRECT') td.classList.add('correct');
          else if (pick.result === 'INCORRECT') td.classList.add('incorrect');
          td.title = `${pick.name} · ${pick.confidence ?? 'No'} confidence points${pick.result ? ` · ${pick.result}` : ''}`;
          td.innerHTML = `${escapeHtml(pick.abbr)}<span class="confidence">(${escapeHtml(pick.confidence ?? '—')})</span>`;
        }
        tr.appendChild(td);
      });
      fragment.appendChild(tr);
    });
    body.replaceChildren(fragment);
    if (!entries.length) body.innerHTML = `<tr><td class="empty-state" colspan="${data.games.length+3}">No participants match that search.</td></tr>`;
    $('showing-count').textContent = `Showing ${entries.length} of ${data.entries.length} entries`;
  }
  search.addEventListener('input', render);
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !['INPUT','TEXTAREA'].includes(document.activeElement.tagName)) { e.preventDefault(); search.focus(); }
    if (e.key === 'Escape' && document.activeElement === search) { search.value = ''; render(); search.blur(); }
  });
  buildHeader(); render();
})();
