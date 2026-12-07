/* ==========================================================
   Origin & Ember Roasters | script.js
   Vanilla JavaScript, no libraries. Four features:
     1. Mobile menu            2. Smooth roast filter
     3. Subscription calculator with confirmation modal
     4. Brew guide tabs
   ========================================================== */
'use strict';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- 1. Mobile hamburger menu ---------- */
function initMenu() {
  const button = document.querySelector('.menu-toggle');
  const menu = document.getElementById('nav-menu');
  if (!button || !menu) return;

  const isDesktop = window.matchMedia('(min-width: 56rem)');
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';

  function setOpen(open) {
    menu.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  button.addEventListener('click', () => setOpen(!isOpen()));

  // Close after choosing a link, tapping outside the header, or pressing Escape
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('click', (event) => {
    if (isOpen() && !event.target.closest('.site-header')) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      button.focus();
    }
  });

  // Reset when the screen grows to desktop size
  isDesktop.addEventListener('change', (event) => {
    if (event.matches) setOpen(false);
  });
}

/* ---------- 2. Roast filter: cards fade out and in ---------- */
function initFilter() {
  const buttons = document.querySelectorAll('[data-filter]');
  const cards = [...document.querySelectorAll('.card[data-roast]')];
  const count = document.getElementById('catalog-count');
  let latestRun = 0; // lets a newer click cancel an older, unfinished one

  // Fade a card in or out. Returns a promise that resolves when it is done.
  function play(card, show) {
    const faded = { opacity: 0, transform: 'scale(0.96)' };
    const normal = { opacity: 1, transform: 'scale(1)' };
    const animation = card.animate(show ? [faded, normal] : [normal, faded], {
      duration: 220,
      easing: 'ease',
      fill: show ? 'none' : 'forwards' // a hidden-to-be card stays faded until we hide it
    });
    return animation.finished.catch(() => {}); // a cancelled animation is not an error
  }

  function updateCount(roast) {
    const shown = cards.filter((card) => !card.hidden).length;
    const noun = shown === 1 ? 'coffee' : 'coffees';
    count.textContent = roast === 'all'
      ? 'Showing all ' + shown + ' ' + noun
      : 'Showing ' + shown + ' ' + roast + ' roast ' + noun;
  }

  async function applyFilter(roast) {
    const run = ++latestRun;
    const matches = (card) => roast === 'all' || card.dataset.roast === roast;

    // Stop any animation still running from a previous click
    cards.forEach((card) => card.getAnimations().forEach((a) => a.cancel()));

    const leaving = cards.filter((card) => !card.hidden && !matches(card));
    const entering = cards.filter((card) => card.hidden && matches(card));

    // 1) fade out the cards that no longer match
    if (!reduceMotion.matches) {
      await Promise.all(leaving.map((card) => play(card, false)));
      if (run !== latestRun) return; // a newer click took over
    }
    leaving.forEach((card) => {
      card.getAnimations().forEach((a) => a.cancel());
      card.hidden = true;
    });

    // 2) fade in the cards that now match
    entering.forEach((card) => {
      card.hidden = false;
      if (!reduceMotion.matches) play(card, true);
    });

    updateCount(roast);
  }

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      applyFilter(button.dataset.filter);
    });
  });
}

/* ---------- 3. Subscription calculator and confirmation modal ---------- */
function initBuilder() {
  const builder = document.querySelector('.builder');
  if (!builder) return;

  // Price per delivery by bag size, and the saving for each delivery frequency.
  // The keys must match the data-value attributes in index.html.
  const sizePrices = { '250g': 18, '500g': 33, '1kg': 60 };
  const frequencyDiscounts = { 'Every week': 0.15, 'Every 2 weeks': 0.10, 'Every month': 0.05 };

  const money = (amount) => '$' + amount.toFixed(2);
  const setText = (id, value) => { document.getElementById(id).textContent = value; };

  // The pressed button in each group is the single source of truth
  const chosen = (group) =>
    builder.querySelector('[data-group="' + group + '"][aria-pressed="true"]').dataset.value;

  // Work out the current order from the selected buttons
  function currentOrder() {
    const size = chosen('size');
    const frequency = chosen('frequency');
    const rate = frequencyDiscounts[frequency];
    const subtotal = sizePrices[size];
    const saving = Math.round(subtotal * rate * 100) / 100; // round to whole cents
    return { size, frequency, grind: chosen('grind'), rate, subtotal, saving, total: subtotal - saving };
  }

  // Write the order into the summary card
  function render() {
    const order = currentOrder();
    setText('sum-size', order.size);
    setText('sum-grind', order.grind);
    setText('sum-frequency', order.frequency);
    setText('sum-subtotal', money(order.subtotal));
    setText('sum-saving', '-' + money(order.saving) + ' (' + Math.round(order.rate * 100) + '%)');
    setText('sum-total', money(order.total));
  }

  // Clicking a choice highlights it (CSS styles aria-pressed="true") and updates the summary
  builder.addEventListener('click', (event) => {
    const button = event.target.closest('[data-group]');
    if (!button) return;

    builder
      .querySelectorAll('[data-group="' + button.dataset.group + '"]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    render();
  });

  // Confirmation modal, built once and reused. <dialog> handles focus and Escape for us.
  const modal = document.createElement('dialog');
  modal.className = 'modal';
  modal.setAttribute('aria-labelledby', 'modal-title');
  modal.innerHTML =
    '<div class="modal-body">' +
      '<h3 id="modal-title">Your box is confirmed</h3>' +
      '<p id="modal-details"></p>' +
      '<p class="modal-total" id="modal-total"></p>' +
      '<button class="btn btn--primary" type="button" data-close>Done</button>' +
    '</div>';
  document.body.append(modal);

  // Close with the button or by clicking the dark backdrop
  modal.addEventListener('click', (event) => {
    if (event.target === modal || event.target.closest('[data-close]')) modal.close();
  });

  document.getElementById('start-box').addEventListener('click', () => {
    const order = currentOrder();

    // TODO: send `order` to your server or checkout service here

    setText('modal-details',
      order.size + ' bag, ' + order.grind.toLowerCase() + ', delivered ' + order.frequency.toLowerCase() + '.');
    setText('modal-total', money(order.total) + ' per delivery');
    modal.showModal();
  });

  render(); // show the starting selection
}

/* ---------- 4. Brew guide tabs (click or arrow keys) ---------- */
function initTabs() {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  if (!tabs.length) return;

  function select(tab) {
    tabs.forEach((t) => {
      const active = t === tab;
      const panel = document.getElementById(t.getAttribute('aria-controls'));

      t.setAttribute('aria-selected', String(active));
      t.tabIndex = active ? 0 : -1; // only the active tab is in the Tab key order
      panel.hidden = !active;

      if (active && !reduceMotion.matches) {
        panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease' });
      }
    });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(tab));

    tab.addEventListener('keydown', (event) => {
      let next = null;
      if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
      if (event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
      if (event.key === 'Home') next = tabs[0];
      if (event.key === 'End') next = tabs[tabs.length - 1];

      if (next) {
        event.preventDefault();
        select(next);
        next.focus();
      }
    });
  });
}

initMenu();
initFilter();
initBuilder();
initTabs();
    
