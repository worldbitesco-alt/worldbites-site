/* World Bites — pedido público de eliminação de conta.
 * Grava o pedido na tabela deletion_requests (insert-only) e confirma no ecrã.
 */
(function () {
  'use strict';

  var form = document.getElementById('deleteForm');
  if (!form) return;

  var emailInput = document.getElementById('deleteEmail');
  var noteInput = document.getElementById('deleteNote');
  var status = document.getElementById('deleteStatus');
  var submit = document.getElementById('deleteSubmit');
  var config = window.WB_AUTH_CONFIG || {};

  function setStatus(message, kind) {
    status.textContent = message;
    status.className = 'account-status' + (kind ? ' is-' + kind : '');
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();

    var email = (emailInput.value || '').trim().toLowerCase();
    var note = (noteInput.value || '').trim();

    if (!validEmail(email)) {
      setStatus('Escreve um email válido, por favor.', 'error');
      emailInput.focus();
      return;
    }

    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      setStatus('Não foi possível enviar agora. Escreve para worldbitesco@gmail.com.', 'error');
      return;
    }

    submit.disabled = true;
    setStatus('A enviar o pedido…', 'pending');

    fetch(config.supabaseUrl + '/rest/v1/deletion_requests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.supabaseAnonKey,
        Authorization: 'Bearer ' + config.supabaseAnonKey,
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        email: email,
        note: note || null,
        source: 'web',
        status: 'pending'
      })
    }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      form.reset();
      setStatus('Pedido registado. Vamos apagar a conta associada a ' + email + ' no prazo máximo de 30 dias. Se precisares de falar com uma pessoa, escreve para worldbitesco@gmail.com.', 'success');
    }).catch(function () {
      setStatus('Não conseguimos registar o pedido. Tenta outra vez ou escreve para worldbitesco@gmail.com.', 'error');
    }).then(function () {
      submit.disabled = false;
    });
  });
})();
