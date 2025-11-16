async function postJSON(path, body) {
  const r = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return r.json();
}

function render(result) {
  const out = document.getElementById('output');
  if (result.error) {
    out.innerHTML = `<div class="card"><strong>Error:</strong> ${result.error}</div>`;
    return;
  }

  out.innerHTML = `
    <div class="card"><strong>Domain:</strong> ${result.domain}</div>
    <div class="card"><strong>Reputation:</strong> ${result.reputation}</div>
    <div class="card"><strong>Title:</strong> ${result.title || '(none found)'}</div>
    <div class="card"><strong>Description:</strong><pre>${result.description || ''}</pre></div>
    <div class="card"><strong>Published:</strong> ${result.published || '(unknown)'}</div>
    <div class="card"><strong>Fact-check hits:</strong> <pre>${JSON.stringify(result.factChecks, null, 2)}</pre></div>
  `;
}

document.getElementById('checkUrl').addEventListener('click', async () => {
  const url = document.getElementById('url').value.trim();
  if (!url) return alert('Enter a URL');
  const r = await postJSON('/verify', { url });
  render(r);
});

document.getElementById('checkText').addEventListener('click', async () => {
  const text = document.getElementById('text').value.trim();
  if (!text) return alert('Paste text');
  const r = await postJSON('/verify', { text });
  render(r);
});