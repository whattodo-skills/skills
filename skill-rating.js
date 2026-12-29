(() => {
  const origin = 'https://www.whattodo.coach';
  if (document.querySelector('wtd-rating')) return;
  // Practice files have independent button styles and navigation handlers.
  // Follow the exercise's own visibility and reset logic. Never fall back to the intro.
  const target = document.currentScript.dataset.end;
  const ending = target && document.querySelector(target);
  if (!ending) return;
  const controls = Array.from(ending.querySelectorAll('button, a'));
  const label = el => el.textContent.trim().replace(/^[^a-z]+/i, '');
  const again = controls.find(el => /^practice (this (request|change|setback) )?again$/i.test(label(el)))
    || controls.find(el => /^(start over|start a new practice|prepare for another situation|work through another thought)$/i.test(label(el)))
    || document.querySelector('#startValues, #ownClearBtn');

  // Keep original handlers mounted for each exercise's reset and draft policy.
  const hide = el => el.style.setProperty('display', 'none', 'important');
  for (const el of controls) {
    if (el === again || /^(save to (my )?(skills stack|dashboard)|ask terribot|done for now|answer ten|help us (design|improve)|share feedback|finish$|use it again|back to start|return to the skills hub|start over$|start a new practice|return later to review)/i.test(label(el))) {
      hide(el);
    }
  }
  ending.querySelectorAll('.paid-note, #paid, #subscriptionNote, .finish-secondary').forEach(hide);
  ending.querySelectorAll('details').forEach(el => {
    if (el.querySelector('summary')?.textContent.trim() === 'More support') hide(el);
  });
  const host = document.createElement('wtd-rating');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host{display:block;clear:both;box-sizing:border-box;width:100%;grid-column:1/-1;margin:24px auto!important;text-align:center;
        color:#182047;font:16px/1.4 system-ui,sans-serif;background:#f7f4ed;border-radius:8px;padding:16px 4px}
      fieldset{padding:0;border:0;margin:0;min-width:0}
      legend{font-weight:650;margin:auto}
      button{background:none;color:#4f5dad;border:0;font:32px/1 system-ui;cursor:pointer;
        width:44px;height:48px;padding:0;border-radius:6px}
      button:focus-visible{outline:2px solid #182047}
      button:disabled{cursor:default}
      [role=status]{font-size:14px}
      #retry{width:auto;height:auto;font:inherit;text-decoration:underline}
      .actions{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;max-width:760px;margin:0 auto 18px}
      .actions button{width:auto;flex:1 1 175px;min-height:48px;height:auto;background:#182047;
        color:white;font:600 16px/1.3 system-ui;padding:10px 12px}
      .actions button:nth-child(2){background:#4f5dad}
      .actions button:last-child{background:#b4dacd;color:#182047}
      .actions button:disabled{background:#e1e4ef;color:#535971}
      #note:not(:empty){margin:-6px 0 18px}
    </style>
    <div class="actions">
      <button type="button" id="reset">Reset and practice again</button>
      <button type="button" id="stack" disabled>Save to Skills Stack</button>
      <button type="button" id="ask" disabled>Ask TerriBot for help</button>
    </div>
    <div id="note" role="status"></div>
    <fieldset disabled><legend>How helpful was this practice?</legend>
      <div id="stars"></div></fieldset>
    <div role="status">Checking your rating...</div>
    <button id="retry" hidden>Try again</button>`;
  ending.append(host);
  const field = root.querySelector('fieldset');
  const status = root.querySelector('fieldset + [role=status]');
  const note = root.querySelector('#note');
  const stack = root.querySelector('#stack');
  const ask = root.querySelector('#ask');
  root.querySelector('#reset').onclick = () => {
    if (ending.id === 'completeActions') ending.classList.remove('show');
    if (again) again.click();
    else location.reload();
  };
  let savedToStack = false;
  let eligible = false;
  let busy = false;
  function actionRequest(action) {
    const bot = action === 'askTerriBot';
    const type = bot ? 'skillAction' : 'practiceEnding';
    const requestId = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      function finish(result) {
        clearTimeout(timer);
        window.removeEventListener('message', receive);
        if (result?.ok) resolve(result);
        else reject(new Error(result?.message || 'Could not confirm the change. Please try again.'));
      }
      function receive(event) {
        const msg = event.data;
        if (event.origin === origin && event.source === window.parent &&
            msg?.type === type + 'Result' && msg.action === action && msg.requestId === requestId) finish(msg);
      }
      const timer = setTimeout(() => finish(null), 10000);
      window.addEventListener('message', receive);
      window.parent.postMessage({ type, action, requestId }, origin);
    });
  }
  async function run(action) {
    if (busy || (action !== 'state' && !eligible)) return;
    busy = stack.disabled = ask.disabled = true;
    note.textContent = { save: 'Saving...', remove: 'Removing...', askTerriBot: 'Opening TerriBot...' }[action] || '';
    try {
      const result = await actionRequest(action);
      if (action === 'askTerriBot') return;
      eligible = result.eligible === true;
      savedToStack = result.saved === true;
      stack.textContent = savedToStack ? 'Remove from Skills Stack' : 'Save to Skills Stack';
      note.textContent = !eligible ? 'Skills Stack and TerriBot require a paid membership.'
        : action === 'state' ? '' : savedToStack ? 'Saved to Skills Stack.' : 'Removed from Skills Stack.';
    } catch (error) {
      note.textContent = error.message;
    } finally {
      busy = false;
      stack.disabled = ask.disabled = !eligible;
    }
  }
  stack.onclick = () => run(savedToStack ? 'remove' : 'save');
  ask.onclick = () => run('askTerriBot');
  const retry = root.querySelector('#retry');
  const group = root.querySelector('#stars');
  let saved = 0;
  let pending;
  const stars = Array.from({ length: 5 }, (_, i) => {
    const star = document.createElement('button');
    star.type = 'button';
    star.setAttribute('aria-label', (i + 1) + ' out of 5 stars');
    star.onclick = () => send(i + 1);
    star.onpointerenter = () => { if (!field.disabled) paint(i + 1); };
    group.append(star);
    return star;
  });
  function paint(value) {
    stars.forEach((star, i) => {
      star.textContent = i < value ? '★' : '☆';
      star.setAttribute('aria-pressed', String(i + 1 === saved));
    });
  }
  group.onpointerleave = () => { if (!pending) paint(saved); };
  function failed() {
    pending = null;
    paint(saved);
    status.textContent = 'Could not confirm your rating.';
    retry.hidden = false;
  }
  function send(value = 0, attempt = 0) {
    if (pending) return;
    field.disabled = true;
    retry.hidden = true;
    paint(value || saved);
    const action = value ? 'rate' : 'ratingState';
    const requestId = crypto.randomUUID();
    if (value) status.textContent = 'Saving...';
    const timer = setTimeout(() => {
      pending = null;
      if (!value && !attempt) send(0, 1);
      else failed();
    }, 6500);
    pending = { action, requestId, timer };
    window.parent.postMessage({ type: 'practiceEnding', action, requestId, rating: value }, origin);
  }
  window.addEventListener('message', event => {
    const data = event.data;
    if (event.source !== window.parent || event.origin !== origin || !pending ||
        data?.type !== 'practiceEndingResult' || data.requestId !== pending.requestId ||
        data.action !== pending.action) return;
    clearTimeout(pending.timer);
    pending = null;
    if (!data.ok) return failed();
    if (data.signedIn === false) {
      status.textContent = 'Sign in to rate this skill.';
      return;
    }
    saved = data.rating;
    paint(saved);
    field.disabled = false;
    status.textContent = saved ? 'Your rating: ' + saved + ' out of 5. Saved.' : 'Choose a star to rate this skill.';
  });
  retry.onclick = () => send();
  let showing = false;
  const observer = new ResizeObserver(() => {
    const visible = host.getClientRects().length > 0;
    if (visible === showing) return;
    showing = visible;
    if (!visible) return;
    if (window.parent === window) {
      status.textContent = 'Open this practice on What To Do! to rate it.';
      return;
    }
    run('state');
    send();
  });
  observer.observe(host);
})();
