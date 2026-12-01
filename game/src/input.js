// KEBUN SENJA — keyboard and mouse input.
// One job: turn raw events into game intents (which tool, which plot, which
// button). Keys and clicks fire their handlers at once, in the event itself,
// so a fast W-then-click never lands on the tool it just left.
export function createInput(canvas, layout, handlers) {
  const state = {
    mouseX: -1,
    mouseY: -1,
    hoverBed: -1,
    hoverPlot: -1,
  };

  function toGame(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    state.mouseX = p.x;
    state.mouseY = p.y;
    const hit = layout.plotAt(p.x, p.y);
    state.hoverBed = hit ? hit.bed : -1;
    state.hoverPlot = hit ? hit.plot : -1;
  });

  canvas.addEventListener('mouseleave', () => {
    state.mouseX = -1;
    state.mouseY = -1;
    state.hoverBed = -1;
    state.hoverPlot = -1;
  });

  canvas.addEventListener('click', (e) => {
    if (handlers && handlers.onClick) handlers.onClick(toGame(e));
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (handlers && handlers.onKey) handlers.onKey(key);
  });

  return state;
}

export function inside(x, y, rect) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}
