/* Navy / white switch for the Work pages (not the home page).
   Load in <head> so the saved choice applies before the page draws.
   A visitor's choice is remembered across pages; without one, the page's own
   data-theme (if any) is used, otherwise navy. */
(function(){
  var root = document.documentElement, KEY = 'jz-theme';
  function saved(){ try { return localStorage.getItem(KEY); } catch(e){ return null; } }
  function apply(t){ if (t === 'white') root.setAttribute('data-theme','white'); else root.removeAttribute('data-theme'); }
  var s = saved(); if (s === 'white' || s === 'navy') apply(s);

  document.addEventListener('DOMContentLoaded', function(){
    var nav = document.querySelector('nav.top'); if (!nav) return;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'theme-switch';
    btn.innerHTML = '<span class="track" aria-hidden="true"><span class="knob"></span></span><span class="lbl">White</span>';
    function sync(){
      var white = root.getAttribute('data-theme') === 'white';
      btn.setAttribute('aria-pressed', white ? 'true' : 'false');
      btn.setAttribute('aria-label', 'White background');
      btn.title = white ? 'Switch to navy background' : 'Switch to white background';
    }
    btn.addEventListener('click', function(){
      var next = root.getAttribute('data-theme') === 'white' ? 'navy' : 'white';
      apply(next); sync();
      try { localStorage.setItem(KEY, next); } catch(e){}
    });
    sync();
    nav.appendChild(btn);
  });
})();
