(() => {
  'use strict';
  const origin = 'https://www.whattodo.coach';
  const meanings = [
    'I didn’t notice any benefit.',
    'It helped a little.',
    'It helped in a noticeable way.',
    'It made a meaningful difference.',
    'It made a major difference in the moment.'
  ];
  const controls = [...document.querySelectorAll('button, a')];
  const label = element => element.textContent.trim().replace(/^[^a-z]+/i, '');
  const reset = controls.findLast(element => /^(practice again|reset and practice again|start over)$/i.test(label(element)));
  const oldSaves = controls.filter(element => /^(save to (?:my |your )?(?:skills stack|dashboard))$/i.test(label(element)));
  const anchor = oldSaves.at(-1) || reset;
  const actionRow = anchor?.closest('.finish-actions, .btn-row, .btns, .actions, .action-row, .button-row');
  const ending = document.createElement('section');
  ending.className = 'practice-ending';
  ending.setAttribute('aria-label', 'Practice feedback and next steps');
  ending.innerHTML = `
    <fieldset>
      <legend>How much did this practice help you right now? <small>(Optional)</small></legend>
      <div class="practice-stars"></div>
      <p class="practice-rating-meaning" aria-live="polite">Choose a star rating from 1 to 5.</p>
      <button type="button" class="practice-submit" disabled>Submit rating</button>
      <p class="practice-rating-status" role="status"></p>
    </fieldset>
    <div class="practice-ending-actions">
      <button type="button" class="practice-reset">Reset and practice again</button>
      <button type="button" class="practice-stack" disabled>Save to your Skills Stack</button>
    </div>
    <p class="practice-stack-status" role="status"></p>
  `;
  const style = document.createElement('style');
  style.textContent = `
    .practice-ending{box-sizing:border-box;width:100%;max-width:1200px;margin:24px auto;padding:20px;color:#182043;background:#fff;border:1px solid #dedfeb;border-radius:16px}
    .practice-ending fieldset{border:0;padding:0;margin:0;min-width:0}
    .practice-ending legend{font-weight:700}
    .practice-ending small{font-weight:400}
    .practice-ending p{margin:8px 0;min-height:1.5em;color:inherit}
    .practice-stars,.practice-ending-actions{display:flex;flex-wrap:wrap;gap:8px}
    .practice-ending button{font:inherit;cursor:pointer;border:1px solid #4b57a4;border-radius:8px;padding:8px 12px;background:#fff;color:#182043}
    .practice-ending button:disabled{opacity:.45;cursor:not-allowed}
    .practice-ending button:focus-visible{outline:3px solid #4b57a4;outline-offset:2px}
    .practice-stars button{min-width:44px;min-height:44px;font-size:26px;color:#805900}
  `;
  document.head.append(style);
  if (actionRow) actionRow.before(ending);
  else if (anchor) anchor.before(ending);
  else {
    const finalScreen = document.querySelector('[data-practice-ending], #screen-complete, #screen-finish, #screen-conclusion, #conclusion, #finish')
      || [...document.querySelectorAll('.section[id^="tab-"]')].at(-1);
    (finalScreen || document.querySelector('main') || document.body).append(ending);
  }
  oldSaves.forEach(element => { element.hidden = true; element.style.display = 'none'; });
  if (reset) { reset.hidden = true; reset.style.display = 'none'; }

  const find = selector => ending.querySelector(selector);
  const stack = find('.practice-stack');
  const submit = find('.practice-submit');
  const meaning = find('.practice-rating-meaning');
  const ratingStatus = find('.practice-rating-status');
  const stackStatus = find('.practice-stack-status');
  let eligible = false, saved = false, selected = 0, rated = false;
  let ratingId, ratingSent = false, pendingStack = false;
  const requests = new Map();

  function request(action, id = crypto.randomUUID(), rating) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { requests.delete(id); reject(); }, 8000);
      requests.set(id, { action, finish(result) { clearTimeout(timer); result.ok ? resolve(result) : reject(); } });
      window.parent.postMessage({ type: 'practiceEnding', action, requestId: id, rating }, origin);
    });
  }
  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== origin || event.data?.type !== 'practiceEndingResult') return;
    const { requestId, action } = event.data;
    const pending = requests.get(requestId);
    if (!pending || pending.action !== action) return;
    requests.delete(requestId);
    pending.finish(event.data);
  });

  const stars = meanings.map((description, index) => {
    const value = index + 1;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '☆';
    button.setAttribute('aria-label', `${value} out of 5. ${description}`);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('pointerenter', () => show(value));
    button.addEventListener('pointerleave', () => show(selected));
    button.addEventListener('focus', () => show(value));
    button.addEventListener('blur', () => show(selected));
    button.addEventListener('click', () => {
      selected = value;
      show(selected);
      stars.forEach((star, i) => star.setAttribute('aria-pressed', String(i + 1 === selected)));
      submit.disabled = false;
    });
    find('.practice-stars').append(button);
    return button;
  });
  function show(value) {
    meaning.textContent = meanings[value - 1] || 'Choose a star rating from 1 to 5.';
    stars.forEach((star, index) => { star.textContent = index < value ? '★' : '☆'; });
  }
  submit.addEventListener('click', async () => {
    if (!selected || rated || ratingSent) return;
    ratingSent = true;
    ratingId ||= crypto.randomUUID();
    submit.disabled = true;
    stars.forEach(star => { star.disabled = true; });
    ratingStatus.textContent = 'Submitting rating…';
    try {
      await request('rate', ratingId, selected);
      rated = true;
      ratingStatus.textContent = 'Thanks for your feedback.';
    } catch {
      ratingStatus.textContent = 'Could not confirm the rating. Please try submitting again.';
      submit.disabled = false;
    } finally { ratingSent = false; }
  });

  function paintStack() {
    stack.disabled = !eligible || pendingStack;
    stack.textContent = saved ? 'Remove from your Skills Stack' : 'Save to your Skills Stack';
  }
  stack.addEventListener('click', async () => {
    if (!eligible || pendingStack) return;
    pendingStack = true;
    paintStack();
    const action = saved ? 'remove' : 'save';
    stackStatus.textContent = action === 'save' ? 'Saving…' : 'Removing…';
    try {
      const state = await request(action);
      eligible = state.eligible === true;
      saved = state.saved === true;
      stackStatus.textContent = !eligible ? 'A paid membership is required.' :
        saved ? 'Skill saved to Your Skills Stack' : 'Skill removed from Your Skills Stack';
    } catch {
      stackStatus.textContent = 'Could not confirm the change. Please try again.';
    } finally {
      pendingStack = false;
      paintStack();
    }
  });
  find('.practice-reset').addEventListener('click', () => {
    if (reset) reset.click();
    else location.reload();
    if (!ratingSent) {
      selected = 0; ratingId = undefined; rated = false;
      stars.forEach(star => { star.disabled = false; star.setAttribute('aria-pressed', 'false'); });
      submit.disabled = true;
      ratingStatus.textContent = '';
      show(0);
    }
  });
  async function loadStack() {
    if (window.parent === window) {
      stackStatus.textContent = 'Open this practice on What To Do! to rate it or use your Skills Stack.';
      stars.forEach(star => { star.disabled = true; });
      return;
    }
    stackStatus.textContent = 'Checking membership…';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const state = await request('state');
        eligible = state.eligible === true;
        saved = state.saved === true;
        stackStatus.textContent = eligible ? '' : 'A paid membership is required.';
        paintStack();
        return;
      } catch { /* The Wix page may still be loading. */ }
    }
    stackStatus.textContent = 'Membership could not be verified.';
  }
  loadStack();
})();
