// The frame round a story's map, put up as soon as the page is: the loader with its per cent, the words, the rail and
// the buttons, so that something is there while three.js and the engine come. The story's map.json is asked for here
// too, so that its lines can be read while the rest loads; engine.js takes it from window.storyMap.
(() => {
  document.body.insertAdjacentHTML('afterbegin', `
<canvas id="c" aria-hidden="true"></canvas>
<main id="words">
  <svg id="lead" aria-hidden="true"></svg>
  <header id="head"></header>
  <ol id="cap" aria-live="polite"></ol>
</main>
<div id="go" class="first" aria-hidden="true"><i></i><span class="first"></span><span class="next">Scroll on</span></div>
<nav id="rail"><div class="fill"></div></nav>
<button id="mode" type="button">Explore the map</button>
<div class="hint">Drag to move the map, scroll to zoom</div>
<div id="scroll"></div>
<div id="msg">
  <div class="wait">
    <p id="tale"></p>
    <div id="load">
      <div class="bar" id="bar" role="progressbar" aria-label="Loading the map" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      <div class="line"><span id="note">Loading the map</span><span id="pct">0%</span></div>
    </div>
  </div>
</div>`);
  window.storyMap = fetch('web/map.json').then(r => { if (!r.ok) throw new Error('web/map.json ' + r.status); return r.json(); });
  window.storyMap.then(({ story }) => {
    document.querySelector('#go .first').textContent = story.hint;
    document.getElementById('rail').setAttribute('aria-label', story.rail);
    // one short line to read at a time while the map comes
    const el = document.getElementById('tale'), lines = story.loading;
    let k = 0;
    el.textContent = lines[0];
    const turn = setInterval(() => {
      if (document.body.classList.contains('ready')) return clearInterval(turn);
      k = (k + 1) % lines.length;
      el.classList.add('out');
      setTimeout(() => { el.textContent = lines[k]; el.classList.remove('out'); }, 360);
    }, 4200);
  }, () => {});        // the engine says what went wrong
})();
