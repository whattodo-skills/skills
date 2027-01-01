// Fit the native guide around the current screen, including late font and layout changes.
(() => {
  if (parent === window) return;
  const css = document.createElement('style');
  css.textContent = `
    html, body {background:#f7f4ed!important;min-height:0!important;height:auto!important}
    body {width:100%!important;max-width:1060px!important;margin-inline:auto!important}
    body > main.wrap {background:transparent!important}
    @media(min-width:768px){
      body > main,body > .wrap,body > .container,body > .app,body > .shell {
        max-width:1060px!important;padding-inline:clamp(14px,2.5vw,24px)!important
      }
    }`;
  document.head.append(css);
  let frame;
  function measure() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const height = Math.ceil(document.body.getBoundingClientRect().height +
        parseFloat(getComputedStyle(document.body).marginTop));
      if (height > 0) parent.postMessage({type:'guidePlayerSize',height},'https://www.whattodo.coach');
    });
  }
  new ResizeObserver(measure).observe(document.body);
  window.addEventListener('load',measure);
  [0,500,1500,3500].forEach(ms => setTimeout(measure,ms));
})();
