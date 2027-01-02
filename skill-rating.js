(() => {
  const origin = 'https://www.whattodo.coach';
  if (document.querySelector('wtd-rating')) return;
  // Practice files have independent button styles and navigation handlers.
  // Follow the exercise's own visibility and reset logic. Never fall back to the intro.
  const actionsOnly = document.currentScript.hasAttribute('data-actions-only');
  const withRating = document.currentScript.hasAttribute('data-with-rating');
  const ratingOnly = document.currentScript.hasAttribute('data-rating-only');
  const target = document.currentScript.dataset.end;
  const ending = target && document.querySelector(target);
  if (!ending) return;
  const legacy = document.currentScript.dataset.legacyEnd;
  const controls = Array.from((legacy ? document.querySelector(legacy) : ending).querySelectorAll('button, a'));
  const label = el => el.textContent.trim().replace(/^[^a-z]+/i, '');
  const again = controls.find(el => /^practice (this (request|change|setback) )?again$/i.test(label(el)))
    || controls.find(el => /^(start over|start a new practice|prepare for another situation|work through another thought)$/i.test(label(el)))
    || document.querySelector('#startValues, #ownClearBtn');

  // Keep original handlers mounted for each exercise's reset and draft policy.
  const hide = el => el.style.setProperty('display', 'none', 'important');
  for (const el of controls) {
    if (el === again || /^(save practice$|save to (my )?(skills stack|dashboard)|ask terribot|done for now|answer ten|help us (design|improve)|share feedback|finish$|use it again|back to start|return to the skills hub|start over$|start a new practice|return later to review)/i.test(label(el))) {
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
      .actions button,.actions a,#submit-rating{box-sizing:border-box;width:auto;flex:1 1 175px;min-height:48px;height:auto;background:#182047;
        color:white;font:600 16px/1.3 system-ui;padding:10px 12px}
      .actions a{display:grid;place-items:center;border-radius:6px;text-decoration:none}
      #submit-rating{margin:8px auto}
      #submit-rating:disabled{background:#e1e4ef;color:#535971}
      .actions button:nth-child(2){background:#4f5dad}
      .actions button:last-child{background:#b4dacd;color:#182047}
      .actions button:disabled{background:#e1e4ef;color:#535971}
      #note:not(:empty){margin:-6px 0 18px}
    </style>
    <div class="actions">
      <button type="button" id="reset">Reset and begin again</button>
      <a href="https://www.whattodo.coach/the-skills-hub" target="_top">Return to The Skills Hub</a>
      <button type="button" id="stack" disabled>Save to Skills Stack</button>
      <button type="button" id="ask" disabled>Ask TerriBot questions</button>
    </div>
    <div id="note" role="status"></div>
    <fieldset disabled><legend>How helpful was this practice?</legend>
      <div id="stars"></div>
      <button type="button" id="submit-rating" disabled>Submit rating</button></fieldset>
    <div role="status">Checking your rating...</div>
    <button id="retry" hidden>Try again</button>`;
  ending.append(host);
  root.querySelector('.actions a').onclick = event => {
    if (window.parent === window) return;
    event.preventDefault();
    window.parent.postMessage({ type: 'practiceEnding', action: 'returnToHub' }, origin);
  };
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
  if (actionsOnly) {
    root.querySelector('#reset').textContent = 'Practice again';
    ask.textContent = 'Ask TerriBot for help';
    if (!document.currentScript.hasAttribute('data-return-to-hub')) root.querySelector('.actions a').remove();
    if (!withRating) {
    field.remove();
    status.remove();
    root.querySelector('#retry').remove();
    let visible = false;
    const access = new ResizeObserver(() => {
      const shown = host.getClientRects().length > 0;
      if (shown && !visible && window.parent !== window && !busy) run('state');
      visible = shown;
    });
    access.observe(host);
    return;
    }
  }
  if (ratingOnly) {
    root.querySelector('.actions').remove();
    note.remove();
  }
  const retry = root.querySelector('#retry');
  const submit = root.querySelector('#submit-rating');
  const group = root.querySelector('#stars');
  let saved = 0;
  let selected = 0;
  let pending;
  const ratingMeanings = ['Not helpful', 'Slightly helpful', 'Moderately helpful', 'Very helpful', 'Extremely helpful'];
  if (withRating) {
    root.querySelector('legend').textContent = 'How helpful was this skill practice?';
    const style = document.createElement('style');
    style.textContent = '#stars{display:flex;justify-content:center} .star-wrap{position:relative;display:inline-flex} .star-tip{display:none;position:absolute;z-index:10;bottom:100%;left:50%;transform:translateX(-50%);width:150px;padding:8px;border-radius:6px;background:#182047;color:white;font:14px/1.4 system-ui;pointer-events:none} .star-wrap:hover .star-tip,.star-wrap:focus-within .star-tip{display:block}';
    root.append(style);
  }
  const stars = Array.from({ length: 5 }, (_, i) => {
    const star = document.createElement('button');
    star.type = 'button';
    star.setAttribute('aria-label', (i + 1) + ' out of 5 stars');
    star.onclick = () => {
      selected = i + 1;
      paint(selected);
      submit.disabled = selected === saved;
      status.textContent = 'Selected ' + selected + ' out of 5 stars.';
    };
    star.onpointerenter = () => { if (!field.disabled) paint(i + 1); };
    if (withRating) {
      const wrap = document.createElement('span');
      wrap.className = 'star-wrap';
      const tip = document.createElement('span');
      tip.className = 'star-tip';
      tip.id = 'rating-meaning-' + (i + 1);
      tip.setAttribute('role', 'tooltip');
      tip.textContent = (i + 1) + ' star' + (i ? 's' : '') + ': ' + ratingMeanings[i];
      star.title = tip.textContent;
      star.setAttribute('aria-label', (i + 1) + ' out of 5 stars: ' + ratingMeanings[i]);
      star.setAttribute('aria-describedby', tip.id);
      star.onfocus = () => { if (!field.disabled) paint(i + 1); };
      star.onblur = () => { if (!pending) paint(selected); };
      wrap.append(star, tip);
      group.append(wrap);
    } else group.append(star);
    return star;
  });
  function paint(value) {
    stars.forEach((star, i) => {
      star.textContent = i < value ? '★' : '☆';
      star.setAttribute('aria-pressed', String(i + 1 === selected));
    });
  }
  group.onpointerleave = () => { if (!pending) paint(selected); };
  submit.onclick = () => { if (selected && selected !== saved) send(selected); };
  function failed() {
    const wasSaving = pending?.action === 'rate' || selected !== saved;
    pending = null;
    paint(selected);
    status.textContent = 'Could not confirm your rating.';
    field.disabled = !wasSaving;
    retry.hidden = wasSaving;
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
      if (ratingOnly && typeof data.signInUrl === 'string' && data.signInUrl.startsWith(origin + '/skillshub/')) {
        const link = document.createElement('a');
        link.href = data.signInUrl;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = ' Open on What To Do!';
        status.append(link);
      }
      return;
    }
    saved = data.rating;
    selected = saved;
    paint(saved);
    field.disabled = false;
    submit.disabled = true;
    status.textContent = saved ? 'Your rating: ' + saved + ' out of 5. Saved.' : 'Choose a star, then select Submit rating.';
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
    if (!ratingOnly) run('state');
    send();
  });
  observer.observe(host);
})();
