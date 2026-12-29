(() => {
  const origin = 'https://www.whattodo.coach';
  if (window.parent === window || document.querySelector('wtd-rating')) return;
  // Practice files have independent button styles and navigation handlers.
  // Follow the exercise's own visibility and reset logic. Never fall back to the intro.
  const target = document.currentScript.dataset.end;
  const ending = target && document.querySelector(target);
  if (!ending) return;
  const host = document.createElement('wtd-rating');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host{display:block;clear:both;margin:24px auto;max-width:680px;text-align:center;
        color:#182047;font:16px/1.4 system-ui,sans-serif;background:#f7f4ed;border-radius:8px;padding:16px 4px}
      fieldset{padding:0;border:0;margin:0;min-width:0}
      legend{font-weight:650;margin:auto}
      button{background:none;color:#4f5dad;border:0;font:32px/1 system-ui;cursor:pointer;
        width:44px;height:48px;padding:0;border-radius:6px}
      button:focus-visible{outline:2px solid #182047}
      button:disabled{cursor:default}
      [role=status]{font-size:14px}
      #retry{width:auto;height:auto;font:inherit;text-decoration:underline}
    </style>
    <fieldset disabled><legend>How helpful was this practice?</legend>
      <div id="stars"></div></fieldset>
    <div role="status">Checking your rating...</div>
    <button id="retry" hidden>Try again</button>`;
  ending.append(host);
  const field = root.querySelector('fieldset');
  const status = root.querySelector('[role=status]');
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
  const observer = new ResizeObserver(() => {
    if (!host.getClientRects().length) return;
    observer.disconnect();
    send();
  });
  observer.observe(host);
})();
