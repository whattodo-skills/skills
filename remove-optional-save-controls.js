(function () {
  'use strict';
  const optionPattern = /save my (?:reflection|practice summary)|save .* in (?:this|my) browser|include my (?:detailed|private)|keep my unfinished answers/i;
  const noticePattern = /where (?:your )?saves? go|private reflection|not included in (?:skills stack saving|analytics)|written answers retained|^\s*(?:off by default|paid account access confirmed)/i;

  function hide(element) {
    element.style.setProperty('display', 'none', 'important');
    element.setAttribute('aria-hidden', 'true');
  }

  function elements(root, selector) {
    return [...(root.matches?.(selector) ? [root] : []), ...root.querySelectorAll(selector)];
  }

  function removeOptionalSaveControls(root) {
    root = root || document;
    elements(root, 'label').forEach(function (label) {
      if (!optionPattern.test(label.textContent || '')) return;
      const input = label.querySelector('input[type="checkbox"]');
      if (input) {
        input.checked = false;
        input.type = 'hidden';
      }
      hide(label.closest('.savebox, .browser-save') || label);
    });
    elements(root, 'p,.note,.helper,.example,.subscription-note,[role="status"],[aria-live]').forEach(function (element) {
      if (!noticePattern.test(element.textContent || '')) return;
      hide(element.closest('.savebox, .browser-save') || element);
    });
  }

  removeOptionalSaveControls(document);
  new MutationObserver(function (records) {
    records.forEach(function (record) {
      record.addedNodes.forEach(function (node) {
        if (node.nodeType === 1) removeOptionalSaveControls(node);
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
