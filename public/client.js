'use strict';
window.Catalogo = (() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  async function request(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(path, { ...options, credentials: 'same-origin', signal: controller.signal, headers: { 'Content-Type': 'application/json', ...options.headers } });
      if (response.status === 204) return null;
      const data = await response.json().catch(() => null);
      if (!response.ok) { const error = new Error(data?.erro || 'Não foi possível concluir. Tente novamente.'); error.status = response.status; throw error; }
      if (data === null) throw new Error('O servidor enviou uma resposta inválida.');
      return data;
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('O servidor demorou para responder. Tente novamente.');
      if (error instanceof TypeError) throw new Error('Não foi possível conectar. Verifique sua conexão.');
      throw error;
    } finally { clearTimeout(timeout); }
  }
  async function session() {
    try { return await request('/auth/me'); } catch (error) { if (error.status === 401) return null; throw error; }
  }
  function avatar(user, extraClass = '') {
    const initials = user.nome.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    const safeImage = typeof user.avatar === 'string' && /^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(user.avatar);
    return `<span class="avatar ${extraClass}" aria-hidden="true">${safeImage ? `<img src="${user.avatar}" alt="">` : escape(initials)}</span>`;
  }
  function header(user) {
    const nav = document.querySelector('#account-nav');
    if (!nav) return;
    nav.innerHTML = user ? `<a href="/perfil" class="account-link">${avatar(user)}<span>Meu perfil</span></a><button class="logout-button" data-logout>Sair</button>` : '<a class="login-link" href="/entrar">Entrar</a><a class="button button-small button-blue" href="/criar-conta">Criar conta</a>';
  }
  let timer;
  function notice(message) {
    const toast = document.querySelector('#toast');
    if (!toast) return;
    clearTimeout(timer); toast.textContent = message; toast.hidden = false;
    timer = setTimeout(() => { toast.hidden = true; }, 5000);
  }
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-logout]');
    if (!button) return;
    button.disabled = true;
    try { await request('/auth/logout', { method: 'POST' }); location.assign('/'); }
    catch (error) { notice(error.message); button.disabled = false; }
  });
  return { request, session, avatar, header, escape, notice };
})();
