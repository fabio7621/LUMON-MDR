export function setupProfile(author, trigger, link) {
  let pinned = false;
  function show(open) {
    link.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (!open) pinned = false;
  }

  author.onpointerenter = (event) => {
    if (event.pointerType === 'mouse') show(true);
  };
  author.onpointerleave = () => {
    if (!pinned && !author.querySelector(':focus-visible')) show(false);
  };
  trigger.onfocus = () => {
    if (trigger.matches(':focus-visible')) show(true);
  };
  trigger.onclick = () => {
    pinned = !pinned;
    show(pinned);
  };
  author.onfocusout = (event) => {
    if (!author.contains(event.relatedTarget)) show(false);
  };
  document.addEventListener('pointerdown', (event) => {
    if (!link.hidden && !author.contains(event.target)) show(false);
  });
  document.addEventListener('keydown', (event) => {
    if (link.hidden || event.key !== 'Escape') return;
    event.stopPropagation();
    if (author.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    show(false);
  });
}
