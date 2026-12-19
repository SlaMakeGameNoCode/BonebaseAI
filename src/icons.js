// Compact line icons drawn in a 24-unit grid.
const lines={
  spring:'M3 4h3l2 16 4-16 4 16 2-16h3',
  pin:'M6 3h12l-2 3v4l4 5H4l4-5V6zM12 15v7',
  step:'M4 16c0-6 2-10 4-10 3 0 4 5 3 7L9 16zM5 19h4v2H5zM14 10c0-4 2-8 4-8 2 0 3 5 3 8l-2 2zM14 14l4 1v2l-4-1z',
  sheet:'M4 3h6v6H4zM14 3h6v6h-6zM4 13h6v7H4zM13 20l1-4 6-6 2 2-6 6z',
  keys:'M2 5h5m8 0h7M7 5l4-4 4 4-4 4zM2 13h11m8 0h1m-9 0 4-4 4 4-4 4zM2 20h2m7 0h11M4 20l3.5-3.5L11 20l-3.5 3.5z',
  diamond:'M12 3l9 9-9 9-9-9z',
  pipette:'M16 3l5 5M14 5l5 5M4 20l1-5L16 4l4 4L9 19z',
  fill:'M3 13l9-9 8 8-9 9zM5 2l9 9M18 19l2-3 2 3a2 2 0 0 1-4 0M4 13h14',
  erase:'M3 14 14 3l7 7-10 10H8zm5-5 7 7M10 20h11',
  paste:'M8 5H4v16h16V5h-4M8 3h8v4H8zM8 12h8M8 16h5',
  move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
  undo:'M9 5 3 11l6 6 M4 11h10a6 6 0 0 1 6 6v2',
  redo:'m15 5 6 6-6 6 M20 11H10a6 6 0 0 0-6 6v2',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4 2.83c-1 .45-1 1-1 2 M12 17h.01',
  open:'M3 19V5h7l2 3h8v3 M3 19l3-8h16l-3 8z',
  save:'M4 3h13l4 4v14H3V3z M7 3v7h9V3 M7 21v-7h10v7',
  download:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  plus:'M12 5v14 M5 12h14',minus:'M5 12h14',down:'m6 9 6 6 6-6',close:'M6 6l12 12M18 6 6 18',
  search:'M16.5 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0 M15 15l6 6',
  imagePlus:'M19 13v8M15 17h8 M12 20H3V4h17v6 M4 17l5-5 4 4 M15 8h.01',
  image:'M3 4h18v16H3z M3 17l6-6 5 5 2-2 5 5 M16 8h.01',
  bones:'M8 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M8 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M7 7l3 3m4 0 3-3M7 17l3-3',
  grid:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  onion:'M12 19a8 8 0 1 1 0-14 M22 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  mirror:'M12 3v18M8 6 2 18h6zM16 6l6 12h-6z',
  contrast:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 3v18 M15 4v16m3-14v12',
  fullscreen:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  fit:'M2 8V3h5m10 0h5v5m0 8v5h-5m-10 0H2v-5M7 8h10v8H7z',
  orbit:'M7 7c-3 1-5 3-5 5 0 3 5 5 10 5s10-2 10-5c0-2-2-4-5-5 M12 4v8m-3 2 3 3-3 3',
  import:'M3 5h7l2 3h9v12H3zM12 10v7m-3-3 3 3 3-3',
  first:'M5 5v14 M18 5 8 12l10 7z',prev:'m15 6-6 6 6 6',next:'m9 6 6 6-6 6',
  play:'M7 4v16l13-8z',pause:'M7 5h3v14H7z M14 5h3v14h-3z',
  loop:'M6 6h12l-3-3m3 3-3 3 M18 18H6l3 3m-3-3 3-3 M3 14v-4q0-3 3-4m15 4v4q0 3-3 4',
  sliders:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10 M7 4h4v4H7zm6 6h4v4h-4zm-6 6h4v4H7z',
  mouse:'M5 10a7 7 0 0 1 14 0v4a7 7 0 0 1-14 0zM12 7v4',
  eye:'M2 12Q12-2 22 12 12 26 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  eyeOff:'M3 3l18 18M9 6q7-1 13 6l-3 4M6 8l-4 4q6 8 13 6',
  reset:'M4 10A8 8 0 1 1 6 18M4 4v6h6',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  layers:'M12 3 2 8l10 5 10-5z M2 12l10 5 10-5M2 16l10 5 10-5',
  copy:'M9 8h12v13H9zM3 16V3h12',
  more:'M5 12h.1M12 12h.1M19 12h.1',
  edit:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  check:'M4 12l6 6L20 6',
  arrowUp:'M12 21V3M6 9l6-6 6 6',
  arrowDown:'M12 3v18M6 15l6 6 6-6'
};
function icon(name,size=17){
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','pause'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='more'?3.5:1.75)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+lines[name]+'"/></svg>';
}
function initIcons(){
  $$('[data-i]').forEach(el=>{
    el.insertAdjacentHTML('afterbegin',icon(el.dataset.i));
    if(!el.textContent.trim()&&el.title)el.setAttribute('aria-label',el.title);
  });
}
