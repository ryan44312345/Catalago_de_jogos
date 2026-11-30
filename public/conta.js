'use strict';
const $ = selector => document.querySelector(selector);
const { request, session, header, avatar, notice } = Catalogo;
const signup = location.pathname === '/criar-conta';
const profilePage = location.pathname === '/perfil';
let user = null;
let pendingAvatar;
let processingPhoto = false;

function message(id, text) { const element = $(id); element.textContent = text; element.hidden = !text; }
function busy(form, value) { form.querySelectorAll('button,input,textarea,select').forEach(control => { control.disabled = value; }); form.setAttribute('aria-busy', String(value)); }
function requireLogin(error) { if (error.status === 401) { location.replace('/entrar'); return true; } return false; }
function renderSummary() {
  $('#profile-avatar').innerHTML = avatar({ ...user, avatar: pendingAvatar === undefined ? user.avatar : pendingAvatar });
  $('#profile-name').textContent = user.nome;
  $('#profile-bio').textContent = user.bio || 'Sua próxima história começa com uma boa partida.';
  $('#profile-since').textContent = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric' }).format(new Date(user.criadoEm));
  $('#remove-avatar').disabled = !(pendingAvatar === undefined ? user.avatar : pendingAvatar);
}
function populateProfile() {
  const form = $('#profile-form');
  ['nome', 'bio', 'plataforma', 'jogoFavorito'].forEach(field => { form.elements[field].value = user[field] || ''; });
  $('#email-form').elements.email.value = user.email;
  $('#bio-count').textContent = user.bio.length;
  renderSummary();
}
async function initialize() {
  $('#page-loading').hidden = false; $('#page-error').hidden = true;
  try {
    user = await session(); header(user);
    if (profilePage && !user) { location.replace('/entrar'); return; }
    if (!profilePage && user) { location.replace('/perfil'); return; }
    if (profilePage) {
      document.title = 'Meu perfil — Catálogo de Jogos';
      populateProfile(); $('#profile-page').hidden = false;
      const reviews = await request('/avaliacoes');
      $('#profile-review-count').textContent = reviews.filter(review => review.jogadorId === user.id).length;
    } else {
      document.title = `${signup ? 'Criar conta' : 'Entrar'} — Catálogo de Jogos`;
      $('#auth-page').hidden = false;
      $('#auth-title').textContent = signup ? 'Entre para a comunidade.' : 'Bom ter você de volta.';
      $('#auth-description').textContent = signup ? 'Crie sua conta e compartilhe o que vale a pena jogar.' : 'Entre para continuar sua partida.';
      $('#auth-submit').textContent = signup ? 'Criar minha conta' : 'Entrar na conta';
      $('#signup-name').hidden = !signup; $('#signup-confirm').hidden = !signup; $('#signup-password-help').hidden = !signup;
      $('#auth-form').elements.nome.required = signup; $('#auth-form').elements.confirmacao.required = signup;
      $('#auth-password').autocomplete = signup ? 'new-password' : 'current-password';
      if (signup) $('#auth-password').minLength = 10;
      $('#auth-switch').innerHTML = signup ? 'Já tem uma conta? <a href="/entrar">Entrar na minha conta</a>' : 'Ainda não tem conta? <a href="/criar-conta">Criar minha conta</a>';
    }
  } catch (error) { $('#auth-page').hidden = true; $('#profile-page').hidden = true; $('#page-error').hidden = false; $('#page-error-text').textContent = error.message; }
  finally { $('#page-loading').hidden = true; }
}
$('#retry-account').addEventListener('click', initialize);
document.addEventListener('click', event => {
  const toggle = event.target.closest('[data-toggle-password]');
  if (!toggle) return;
  const input = document.getElementById(toggle.dataset.togglePassword);
  input.type = input.type === 'password' ? 'text' : 'password';
  toggle.textContent = input.type === 'password' ? 'Mostrar' : 'Ocultar';
  toggle.setAttribute('aria-pressed', String(input.type === 'text'));
});
$('#auth-form').addEventListener('submit', async event => {
  event.preventDefault(); const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  message('#auth-error', '');
  if (signup && data.senha !== data.confirmacao) { message('#auth-error', 'As senhas precisam ser iguais.'); return; }
  delete data.confirmacao; if (!signup) delete data.nome;
  busy(form, true); $('#auth-submit').textContent = signup ? 'Criando conta…' : 'Entrando…';
  try { await request(signup ? '/auth/cadastro' : '/auth/login', { method: 'POST', body: JSON.stringify(data) }); location.assign('/perfil'); }
  catch (error) { message('#auth-error', error.message); }
  finally { busy(form, false); $('#auth-submit').textContent = signup ? 'Criar minha conta' : 'Entrar na conta'; }
});
$('#profile-form').elements.bio.addEventListener('input', event => { $('#bio-count').textContent = event.target.value.length; });
$('#avatar-file').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  message('#profile-error', ''); message('#profile-success', '');
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { message('#profile-error', 'Escolha uma foto PNG, JPEG ou WebP de até 5 MB.'); event.target.value = ''; return; }
  processingPhoto = true; busy($('#profile-form'), true); $('#avatar-status').textContent = 'Preparando sua foto…';
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    if (bitmap.width * bitmap.height > 16000000) throw new Error('Escolha uma foto com até 16 megapixels.');
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const side = Math.min(bitmap.width, bitmap.height);
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256);
    pendingAvatar = canvas.toDataURL('image/webp', .85);
    renderSummary(); $('#avatar-status').textContent = 'Foto pronta. Clique em Salvar perfil para confirmar.';
  } catch (error) { message('#profile-error', error.message || 'Não foi possível abrir a foto.'); $('#avatar-status').textContent = ''; }
  finally { bitmap?.close(); processingPhoto = false; busy($('#profile-form'), false); renderSummary(); event.target.value = ''; }
});
$('#remove-avatar').addEventListener('click', () => { pendingAvatar = null; renderSummary(); $('#avatar-status').textContent = 'Clique em Salvar perfil para confirmar a remoção.'; });
$('#profile-form').addEventListener('submit', async event => {
  event.preventDefault(); if (processingPhoto) return;
  const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
  if (pendingAvatar !== undefined) data.avatar = pendingAvatar;
  busy(form, true); message('#profile-error', ''); message('#profile-success', '');
  try {
    user = await request('/auth/perfil', { method: 'PATCH', body: JSON.stringify(data) }); pendingAvatar = undefined;
    header(user); populateProfile(); $('#avatar-status').textContent = ''; message('#profile-success', 'Perfil salvo. Ficou com a sua cara!');
  } catch (error) { if (!requireLogin(error)) message('#profile-error', error.message); }
  finally { busy(form, false); renderSummary(); }
});
for (const kind of ['email', 'password']) {
  $(`#${kind}-form`).addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
    message(`#${kind}-error`, ''); message(`#${kind}-success`, '');
    if (kind === 'password' && data.novaSenha !== data.confirmacao) { message('#password-error', 'As novas senhas precisam ser iguais.'); return; }
    delete data.confirmacao; busy(form, true);
    try {
      const result = await request(kind === 'email' ? '/auth/perfil' : '/auth/senha', { method: kind === 'email' ? 'PATCH' : 'PUT', body: JSON.stringify(data) });
      form.reset(); if (kind === 'email') { user = result; form.elements.email.value = user.email; }
      message(`#${kind}-success`, kind === 'email' ? 'Email atualizado.' : 'Senha atualizada. Suas outras sessões foram encerradas.');
    } catch (error) { if (!requireLogin(error)) message(`#${kind}-error`, error.message); }
    finally { busy(form, false); }
  });
}
$('#open-delete-account').addEventListener('click', () => { $('#account-delete-form').reset(); message('#account-delete-error', ''); $('#account-delete-dialog').showModal(); });
$('#cancel-delete-account').addEventListener('click', () => $('#account-delete-dialog').close());
$('#account-delete-dialog').addEventListener('cancel', event => { if ($('#account-delete-form').getAttribute('aria-busy') === 'true') event.preventDefault(); });
$('#account-delete-form').addEventListener('submit', async event => {
  event.preventDefault(); const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
  busy(form, true); message('#account-delete-error', '');
  try { await request(`/jogadores/${user.id}`, { method: 'DELETE', body: JSON.stringify(data) }); location.assign('/'); }
  catch (error) { if (!requireLogin(error)) message('#account-delete-error', error.message); }
  finally { busy(form, false); }
});
initialize();
