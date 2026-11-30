'use strict';

const $ = selector => document.querySelector(selector);
const state = { jogadores: [], avaliacoes: [], user: null, view: 'avaliacoes', search: '', sort: 'recentes', loading: true, error: '', editing: null, deleting: null };
const icons = {
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 4 5 5M4 20l5-1L21 7l-5-5L4 14z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>'
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
function normalize(value) { return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function plural(count, singular, pluralForm) { return count === 1 ? singular : pluralForm; }
function initials(nome) { return nome.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }

async function api(path, options = {}) {
  try {
    return await Catalogo.request(path, options);
  } catch (error) {
    if (error.status === 401) { state.user = null; Catalogo.header(null); render(); }
    throw error;
  }
}

async function loadData() {
  state.loading = true;
  state.error = '';
  render();
  try {
    const [jogadores, avaliacoes, user] = await Promise.all([api('/jogadores'), api('/avaliacoes'), Catalogo.session()]);
    if (!Array.isArray(jogadores) || !Array.isArray(avaliacoes)) throw new Error('O catálogo recebeu dados inválidos. Tente novamente.');
    state.jogadores = jogadores;
    state.avaliacoes = avaliacoes;
    state.user = user;
    Catalogo.header(user);
  } catch (error) { state.error = error.message; }
  finally { state.loading = false; render(); }
}

function coverFor(game) {
  const title = normalize(game);
  if (title.includes('minecraft')) return 0;
  if (title.includes('stardew')) return 1;
  if (title.includes('hollow')) return 2;
  if (title.includes('portal')) return 3;
  return [...title].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4;
}
function actions(type, record) {
  if (!state.user) return '';
  if (type === 'jogadores') return state.user.id === record.id ? '<a class="player-edit-link" href="/perfil">Meu perfil</a>' : '';
  if (record.jogadorId !== state.user.id) return '';
  const name = escapeHtml(type === 'avaliacoes' ? record.jogo : record.nome);
  return `<div class="card-actions"><button class="icon-button" data-edit="${type}" data-id="${record.id}" aria-label="Editar ${name}" title="Editar">${icons.edit}</button><button class="icon-button danger" data-delete="${type}" data-id="${record.id}" aria-label="Excluir ${name}" title="Excluir">${icons.trash}</button></div>`;
}
function reviewCard(review) {
  const name = review.jogador?.nome || state.jogadores.find(player => player.id === review.jogadorId)?.nome || 'Jogador';
  return `<article class="review-card"><div class="cover cover-${coverFor(review.jogo)}" aria-hidden="true"><span class="cover-label">AVALIAÇÃO</span><span class="score">${review.nota}<small>/10</small></span></div><div class="card-body"><h3>${escapeHtml(review.jogo)}</h3><span class="sr-only">Nota: ${review.nota} de 10.</span><p class="review-comment">${escapeHtml(review.comentario)}</p><div class="review-bottom">${Catalogo.avatar(review.jogador || { nome: name })}<span class="review-author" title="${escapeHtml(name)}">${escapeHtml(name)}</span>${actions('avaliacoes', review)}</div></div></article>`;
}
function playerCard(player) {
  const count = state.avaliacoes.filter(review => review.jogadorId === player.id).length;
  return `<article class="player-card">${Catalogo.avatar(player)}<h3>${escapeHtml(player.nome)}</h3><p class="player-details">${escapeHtml(player.bio || 'Mais uma fase, mais uma história.')}</p>${player.jogoFavorito ? `<p class="player-game">Favorito: ${escapeHtml(player.jogoFavorito)}</p>` : ''}${player.plataforma ? `<p class="player-details">${escapeHtml(player.plataforma)}</p>` : ''}<div class="player-meta"><span><strong>${count}</strong> ${plural(count, 'avaliação', 'avaliações')}</span>${actions('jogadores', player)}</div></article>`;
}
function render() {
  const reviewsView = state.view === 'avaliacoes';
  $('#catalog-title').textContent = reviewsView ? 'Dê o play nas opiniões.' : 'Quem está no controle.';
  $('#catalog-description').textContent = reviewsView ? 'Descubra jogos pelos olhos de quem já jogou.' : 'Conheça os jogadores que dão vida ao catálogo.';
  $('#primary-create').dataset.action = reviewsView ? 'nova-avaliacao' : 'novo-jogador';
  $('#primary-create').innerHTML = `<span aria-hidden="true">+</span> ${reviewsView ? 'Nova avaliação' : state.user ? 'Meu perfil' : 'Criar minha conta'}`;
  $('#search').placeholder = reviewsView ? 'Buscar jogo ou jogador…' : 'Buscar jogador ou bio…';
  $('#sort option[value="nota"]').disabled = !reviewsView;
  document.querySelectorAll('[data-view]').forEach(button => {
    const selected = button.dataset.view === state.view;
    button.classList.toggle(button.matches('button') ? 'selected' : 'active', selected);
    if (button.matches('button')) button.setAttribute('aria-pressed', String(selected));
  });
  const content = $('#catalog-content');
  content.setAttribute('aria-busy', String(state.loading));
  const ready = !state.loading && !state.error;
  $('#total-jogos').textContent = ready ? new Set(state.avaliacoes.map(review => normalize(review.jogo.trim()))).size : '—';
  $('#total-avaliacoes').textContent = ready ? state.avaliacoes.length : '—';
  $('#total-jogadores').textContent = ready ? state.jogadores.length : '—';
  $('#review-count').textContent = ready ? state.avaliacoes.length : '—';
  $('#player-count').textContent = ready ? state.jogadores.length : '—';
  $('#primary-create').disabled = !ready;
  if (state.loading) {
    $('#result-count').textContent = 'Carregando o catálogo…';
    content.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    return;
  }
  if (state.error) {
    $('#result-count').textContent = 'Catálogo indisponível';
    content.innerHTML = `<div class="empty-state" role="alert"><div class="empty-symbol" aria-hidden="true">PAUSE</div><h3>Uma pausa na partida.</h3><p>${escapeHtml(state.error)} Verifique se o banco está configurado e tente novamente.</p><button class="button button-blue" data-action="recarregar">Tentar novamente</button></div>`;
    return;
  }
  let records = [...(reviewsView ? state.avaliacoes : state.jogadores)];
  const query = normalize(state.search.trim());
  if (query) records = records.filter(record => normalize(reviewsView ? `${record.jogo} ${record.comentario} ${record.jogador?.nome || ''}` : `${record.nome} ${record.bio} ${record.jogoFavorito} ${record.plataforma}`).includes(query));
  records.sort((a, b) => state.sort === 'nota' && reviewsView ? b.nota - a.nota || b.id - a.id : state.sort === 'nome' ? (a.jogo || a.nome).localeCompare(b.jogo || b.nome, 'pt-BR') : b.id - a.id);
  const label = reviewsView ? plural(records.length, 'avaliação', 'avaliações') : plural(records.length, 'jogador', 'jogadores');
  $('#result-count').textContent = `${records.length} ${label}${query ? ' na busca' : ' no catálogo'}`;
  if (!records.length) {
    content.innerHTML = `<div class="empty-state"><div class="empty-symbol" aria-hidden="true">${query ? '?' : 'START'}</div><h3>${query ? 'Nada por aqui… ainda.' : reviewsView ? 'A primeira opinião pode ser sua.' : 'Toda partida começa com um jogador.'}</h3><p>${query ? 'Tente outro nome ou limpe a busca para ver todo o catálogo.' : reviewsView ? 'Cadastre um jogador e conte o que achou do seu jogo favorito.' : 'Crie um perfil para começar a compartilhar suas avaliações.'}</p><button class="button button-blue" data-action="${query ? 'limpar-busca' : reviewsView && state.jogadores.length ? 'nova-avaliacao' : 'novo-jogador'}">${query ? 'Limpar busca' : reviewsView && state.jogadores.length ? 'Escrever avaliação' : 'Cadastrar jogador'}</button></div>`;
    return;
  }
  content.innerHTML = records.map(reviewsView ? reviewCard : playerCard).join('');
}

let toastTimer;
function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 5000);
}
function openEditor(type, record = null) {
  if (type === 'jogadores') { location.assign(state.user ? '/perfil' : '/criar-conta'); return; }
  if (!state.user) { location.assign('/entrar'); return; }
  if (state.loading || state.error) { toast('Carregue o catálogo antes de cadastrar ou editar.'); return; }
  state.editing = { type, id: record?.id || null };
  $('#editor-title').textContent = type === 'avaliacoes' ? record ? 'Editar avaliação' : 'Nova avaliação' : record ? 'Editar jogador' : 'Novo jogador';
  $('#editor-intro').textContent = type === 'avaliacoes' ? 'Terminou uma fase? Conte o que achou. Sua nota vai de 0 a 10.' : 'Escolha um nome e informe seu email para entrar na partida.';
  $('#save-button').textContent = type === 'avaliacoes' ? 'Salvar avaliação' : 'Salvar jogador';
  $('#save-button').disabled = false;
  $('#form-error').hidden = true;
  $('#editor-fields').innerHTML = type === 'avaliacoes' ? `
    <p class="review-identity">Publicando como <strong>${escapeHtml(state.user.nome)}</strong></p>
    <div class="form-inline"><label class="form-field">Nome do jogo<input name="jogo" maxlength="191" required value="${escapeHtml(record?.jogo || '')}" placeholder="Ex.: Minecraft"></label><label class="form-field">Nota (0–10)<input name="nota" type="number" min="0" max="10" step="1" required value="${record?.nota ?? ''}" placeholder="0 a 10"></label></div>
    <label class="form-field">Sua opinião<textarea name="comentario" required maxlength="10000" placeholder="O que fez esse jogo valer a partida?">${escapeHtml(record?.comentario || '')}</textarea><small>Compartilhe sua experiência, sem spoilers.</small></label>` : `
    <label class="form-field">Nome<input name="nome" autocomplete="name" required maxlength="191" value="${escapeHtml(record?.nome || '')}" placeholder="Como podemos chamar você?"></label>
    <label class="form-field">Email<input name="email" type="email" autocomplete="email" required maxlength="191" value="${escapeHtml(record?.email || '')}" placeholder="voce@exemplo.com"></label>`;
  $('#editor-dialog').showModal();
}

function setEditorBusy(busy) {
  $('#editor-form').querySelectorAll('input, select, textarea, button').forEach(control => { control.disabled = busy; });
}
$('#editor-form').addEventListener('submit', async event => {
  event.preventDefault();
  const editing = state.editing;
  if (!editing) return;
  const data = Object.fromEntries(new FormData(event.currentTarget));
  if (editing.type === 'avaliacoes') data.nota = Number(data.nota);
  setEditorBusy(true);
  $('#save-button').textContent = 'Salvando…';
  $('#form-error').hidden = true;
  try {
    await api(`/${editing.type}${editing.id ? `/${editing.id}` : ''}`, { method: editing.id ? 'PUT' : 'POST', body: JSON.stringify(data) });
    $('#editor-dialog').close();
    toast(editing.type === 'avaliacoes' ? 'Avaliação salva. Obrigado por compartilhar!' : 'Jogador salvo. Tudo pronto para a próxima fase!');
    await loadData();
  } catch (error) { $('#form-error').textContent = error.message; $('#form-error').hidden = false; }
  finally {
    setEditorBusy(false);
    $('#save-button').textContent = editing.type === 'avaliacoes' ? 'Salvar avaliação' : 'Salvar jogador';
  }
});
$('#editor-dialog').addEventListener('cancel', event => { if ($('#save-button').disabled) event.preventDefault(); });

function openDelete(type, id) {
  const record = state[type].find(item => item.id === id);
  if (!record) return;
  state.deleting = { type, id };
  $('#delete-title').textContent = type === 'avaliacoes' ? 'Excluir avaliação?' : 'Excluir jogador?';
  $('#delete-description').textContent = type === 'avaliacoes' ? `A avaliação de “${record.jogo}” será excluída. Essa ação não pode ser desfeita.` : `O jogador “${record.nome}” será excluído. Exclua primeiro as avaliações vinculadas a ele. Essa ação não pode ser desfeita.`;
  $('#delete-error').hidden = true;
  $('#confirm-delete').disabled = false;
  $('#delete-dialog').showModal();
}
$('#confirm-delete').addEventListener('click', async () => {
  const deleting = state.deleting;
  if (!deleting) return;
  $('#delete-dialog').querySelectorAll('button').forEach(button => { button.disabled = true; });
  $('#confirm-delete').textContent = 'Excluindo…';
  try {
    await api(`/${deleting.type}/${deleting.id}`, { method: 'DELETE' });
    $('#delete-dialog').close();
    toast('Registro excluído.');
    await loadData();
  } catch (error) { $('#delete-error').textContent = error.message; $('#delete-error').hidden = false; }
  finally { $('#delete-dialog').querySelectorAll('button').forEach(button => { button.disabled = false; }); $('#confirm-delete').textContent = 'Excluir'; }
});
$('#delete-dialog').addEventListener('cancel', event => { if ($('#confirm-delete').disabled) event.preventDefault(); });

document.addEventListener('click', event => {
  const view = event.target.closest('[data-view]');
  if (view) {
    state.view = view.dataset.view;
    if (state.view === 'jogadores' && state.sort === 'nota') { state.sort = 'recentes'; $('#sort').value = 'recentes'; }
    state.search = ''; $('#search').value = ''; render(); return;
  }
  const edit = event.target.closest('[data-edit]');
  if (edit) { openEditor(edit.dataset.edit, state[edit.dataset.edit].find(item => item.id === Number(edit.dataset.id))); return; }
  const remove = event.target.closest('[data-delete]');
  if (remove) { openDelete(remove.dataset.delete, Number(remove.dataset.id)); return; }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'novo-jogador') openEditor('jogadores');
  if (action === 'nova-avaliacao') openEditor('avaliacoes');
  if (action === 'fechar-dialog') $('#editor-dialog').close();
  if (action === 'cancelar-exclusao') $('#delete-dialog').close();
  if (action === 'recarregar' && !state.loading) loadData();
  if (action === 'limpar-busca') { state.search = ''; $('#search').value = ''; render(); $('#search').focus(); }
});
$('#search').addEventListener('input', event => { state.search = event.target.value; render(); });
$('#sort').addEventListener('change', event => { state.sort = event.target.value; render(); });
loadData();
