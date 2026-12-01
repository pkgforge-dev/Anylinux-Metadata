// Backlog Queue View

const backlogSearchEl = document.getElementById('backlogSearch');
const backlogTableBodyEl = document.getElementById('backlogTableBody');
const backlogResultsCountEl = document.getElementById('backlogResultsCount');

function renderBacklogTable() {
  if (!backlogTableBodyEl) return;
  const query = (backlogSearchEl?.value || '').toLowerCase().trim();
  const pendingList = statusData.pending || [];

  const filtered = pendingList.filter((item) => {
    return (
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.slug.toLowerCase().includes(query) ||
      item.repo.toLowerCase().includes(query)
    );
  });

  if (backlogResultsCountEl) {
    backlogResultsCountEl.innerText = filtered.length === 0
      ? 'No pending applications match your search query'
      : `Showing ${filtered.length} of ${pendingList.length} pending applications`;
  }

  backlogTableBodyEl.innerHTML = '';

  if (filtered.length === 0) {
    backlogTableBodyEl.innerHTML = `
      <tr role="status">
        <td colspan="3" style="text-align: center; padding: 2.5rem; color: var(--text-dim);">
          No pending applications match your search query.
        </td>
      </tr>
    `;
    return;
  }

  filtered.forEach((item) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${escapeHtml(item.name)}</strong></td>
      <td><span class="slug-code">${escapeHtml(item.slug)}</span></td>
      <td><a href="https://github.com/${escapeHtml(item.repo)}" target="_blank" class="link-btn">${escapeHtml(item.repo)}</a></td>
    `;

    backlogTableBodyEl.appendChild(tr);
  });
}

function initBacklog() {
  if (backlogSearchEl) {
    backlogSearchEl.addEventListener('input', renderBacklogTable);
  }
}
