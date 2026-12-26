'use strict';

const investmentPlanDefinitions = [{
  id: 'select',
  name: 'Mom’s Select',
  min: 500000,
  max: 4999999,
  rateBps: 60,
  days: 160,
  slotsRemaining: 39,
  description: 'A thoughtful place to begin.',
  icon: 'leaf'
}, {
  id: 'prime',
  name: 'Mom’s Prime',
  min: 5000000,
  max: 24999999,
  rateBps: 70,
  days: 130,
  slotsRemaining: 74,
  description: 'Your next chapter, with a little more.',
  icon: 'trend'
}, {
  id: 'signature',
  name: 'Mom’s Signature',
  min: 25000000,
  max: null,
  rateBps: 90,
  days: 100,
  slotsRemaining: 252,
  description: 'A distinctive choice, with your personal touch.',
  icon: 'spark'
}];
const investmentPlanImages = {
  select: 'fillet.webp',
  prime: 'burger.webp',
  signature: 'chicken.webp'
};
function investmentPlanRangeLabel(plan) {
  return `${cash(plan.min)}${plan.max === null ? ' and above' : `–${cash(plan.max)}`}`;
}
function dailyInterestCents(principal, rateBps) {
  return Math.floor((principal * rateBps + 5000) / 10000);
}
function rateLabel(bps) {
  return (bps / 100).toFixed(2) + '%';
}
function investmentStatus(inv) {
  return inv.status === 'active' ? 'Active' : inv.status === 'completed' ? 'Term completed' : inv.status === 'stopped' ? 'Stopped' : inv.status === 'pending_rate' ? 'Pending verification' : 'Legacy · terms unset';
}
function freshInvestment(plan, amount, id, at = Date.now()) {
  return {
    id,
    name: plan.name,
    plan: plan.id,
    amount,
    rate_bps: plan.rateBps,
    term_days: plan.days,
    credited_days: 0,
    started_at: new Date(at).toISOString(),
    matures_at: new Date(at + plan.days * 86400000).toISOString(),
    created_at: new Date(at).toISOString(),
    status: 'active',
    daily_amount: dailyInterestCents(amount, plan.rateBps),
    earned: 0
  };
}
function emptyPortalState() {
  return {
    user: null,
    wallet: {
      balance: 0,
      held: 0,
      invested: 0,
      earnings: 0,
      daily_earnings: 0
    },
    plan_slots: {
      select: 39,
      prime: 74,
      signature: 252
    },
    investments: [],
    transactions: [],
    wallet_requests: [],
    withdrawal_accounts: [],
    franchise_applications: []
  };
}
function planInvestmentPage() {
  return `<div class="investment-page"><header class="investment-page-heading"><div><h1>Explore Plans</h1><p>Choose a plan that fits your financial goals.</p></div><button class="btn btn-primary" data-action="invest">${I('plus')}New Investment</button></header>
<details class="investment-info">
<summary><span class="investment-info-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5m0-8h.01"></path></svg></span><strong>How interest is calculated</strong><span class="investment-info-chevron" aria-hidden="true"></span></summary>
<div class="investment-info-copy"><p>Daily interest is calculated on your original invested amount using simple interest, without compounding. The daily amount is rounded to the nearest cent, and the first credit is scheduled after 24 hours.</p><p>Credits stop when the plan term is complete. Principal remains allocated until a release process is agreed and is not automatically released at maturity. An allocation records an internal balance movement and does not process a bank payment.</p></div>
</details>
<section class="earning-plans" aria-label="Investment plans">${plans.map(p => {
    var _state$plan_slots$p$i, _state$plan_slots;
    const daily = dailyInterestCents(p.min, p.rateBps);
    const slots = Number((_state$plan_slots$p$i = (_state$plan_slots = state.plan_slots) === null || _state$plan_slots === void 0 ? void 0 : _state$plan_slots[p.id]) !== null && _state$plan_slots$p$i !== void 0 ? _state$plan_slots$p$i : p.slotsRemaining);
    const soldOut = slots <= 0;
    const signature = p.id === 'signature';
    return `<article class="earning-plan earning-plan-${p.id} ${p.id === 'prime' ? 'earning-plan-featured' : ''}"><div class="earning-plan-top"><div class="earning-plan-brand"><div class="investment-icon">${I(p.icon)}</div>${signature ? `<h2>${p.name}</h2>` : ''}</div><span class="earning-term">${p.days} days</span></div><div class="investment-plan-heading">${signature ? '' : `<h2>${p.name}</h2><p class="earning-plan-description">${p.description}</p>`}<span class="earning-slots"><strong>${slots}</strong> slots remaining</span></div><div class="earning-middle"><div class="earning-rate">${rateLabel(p.rateBps)}<span>daily interest</span></div><div class="earning-art" aria-hidden="true"><img src="/assets/${investmentPlanImages[p.id]}" alt="" width="200" height="200" decoding="async"></div></div><div class="earning-start"><span>Investment amount</span><strong><span>${cash(p.min)}</span>${p.max === null ? '<span>and above</span>' : `<span class="investment-range-separator">to</span><span>${cash(p.max)}</span>`}</strong></div><div class="earning-breakdown"><div><span>Daily at the minimum</span><strong>${cash(daily)}</strong></div><div><span>Illustrative interest over ${p.days} days</span><strong>${cash(daily * p.days)}</strong></div></div><button class="btn btn-primary" data-action="invest" data-id="${p.id}" ${soldOut ? 'disabled' : ''}>${soldOut ? 'Sold out' : `Choose ${p.name.replace('Mom’s ', '')} ${I('arrow')}`}</button><p class="earning-card-note">Illustrative calculation · Actual earnings depend on the amount allocated.</p></article>`;
  }).join('')}</section>
<section class="earning-summary"><div>${I('leaf')}<span>Total interest credited<strong>${cash(state.wallet.earnings)}</strong></span></div><div>${I('clock')}<span>Scheduled daily earnings<strong>${cash(state.wallet.daily_earnings || 0)}</strong></span></div><p>Credits begin after 24 hours and stop when the term is complete. Principal remains allocated until a release process is agreed.</p></section>
<section class="panel investment-ledger"><div class="panel-head"><h2>Your investments</h2><span class="neutral-tag">${state.investments.length} TOTAL</span></div><div class="table-wrap"><table><thead><tr><th>Plan / principal</th><th>Daily interest</th><th>Progress</th><th>Interest credited</th><th>Status</th></tr></thead><tbody>${state.investments.length ? state.investments.map(inv => `<tr><td><strong class="investment-name">${esc(inv.name)}</strong><small class="investment-sub">${cash(inv.amount)}</small></td><td>${inv.term_days ? `${rateLabel(inv.rate_bps)}<small class="investment-sub">${cash(dailyInterestCents(inv.amount, inv.rate_bps))} / day</small>` : 'Not set'}</td><td>${inv.term_days ? `${inv.credited_days || 0} / ${inv.term_days} days<small class="investment-sub">Ends ${new Date(inv.matures_at).toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Manila'
  })}</small>` : 'Legacy allocation'}</td><td>${cash(inv.earned || 0)}</td><td><span class="status-pill ${inv.status === 'active' ? '' : 'pending'}">${investmentStatus(inv)}</span></td></tr>`).join('') : '<tr><td colspan="5" style="text-align:center;padding:30px">Your investments will appear here.</td></tr>'}</tbody></table></div></section>${walletNotice()}</div>`;
}
function openInvestmentModal(planId = 'select') {
  if (!signed()) return;
  const hasSlots = p => {
    var _state$plan_slots$p$i2, _state$plan_slots2;
    return Number((_state$plan_slots$p$i2 = (_state$plan_slots2 = state.plan_slots) === null || _state$plan_slots2 === void 0 ? void 0 : _state$plan_slots2[p.id]) !== null && _state$plan_slots$p$i2 !== void 0 ? _state$plan_slots$p$i2 : p.slotsRemaining) > 0;
  };
  const plan = plans.find(p => p.id === planId && hasSlots(p)) || plans.find(hasSlots);
  if (!plan) {
    toast('No slots remain for any investment plan.');
    return;
  }
  openModal(`<div class="investment-modal-hero investment-modal-hero-${plan.id}" data-plan-id="${plan.id}"><div class="investment-modal-hero-copy"><h1 id="investment-hero-title">${plan.name}</h1><p id="investment-hero-description">${plan.description}</p></div><div class="investment-modal-art" aria-hidden="true"><span class="investment-modal-orb"></span><span class="investment-modal-spark">${I('spark')}</span><img id="investment-hero-image" src="/assets/${investmentPlanImages[plan.id]}" alt="" width="360" height="360" decoding="async"></div><div class="investment-modal-stats"><div><strong id="investment-hero-rate">${rateLabel(plan.rateBps)}</strong><span>daily interest</span></div><div><strong id="investment-hero-days">${plan.days} days</strong><span>plan duration</span></div></div></div><div class="investment-modal-body"><h2 id="dialog-title">Review your plan</h2><p>Review the amount and plan terms before you start.</p><form id="money-form" data-type="invest" data-request-id="${requestId()}"><div class="field"><label for="plan-choice">Choose your plan</label><select id="plan-choice" name="plan">${plans.map(p => `<option value="${p.id}" ${p.id === plan.id ? 'selected' : ''}>${p.name} · ${investmentPlanRangeLabel(p)}</option>`).join('')}</select></div><div class="field"><label for="money-amount">Amount in Philippine Pesos</label><input id="money-amount" name="amount" inputmode="decimal" type="text" value="${plan.min / 100}" required maxlength="12" autocomplete="off"><small id="investment-plan-range">${investmentPlanRangeLabel(plan)}</small></div><div id="investment-quote"></div><div class="detail-row investment-modal-balance"><span>Available balance</span><strong>${cash(state.wallet.balance)}</strong></div><div class="form-message" role="status"></div><button class="btn btn-primary" type="submit">Start plan ${I('arrow')}</button><p class="fineprint">Credits use simple interest on the original amount, rounded to the nearest cent per day. The first credit is after 24 hours. Principal is not automatically released at maturity. This records an internal allocation and does not process a bank payment.</p></form></div>`, true, 'investment-modal-dialog');
  updateInvestmentQuote();
}
function resetInvestmentChoiceButton(button, original) {
  button.innerHTML = original.html;
  button.className = original.className;
  button.disabled = original.disabled;
  button.style.minWidth = original.minWidth;
  button.removeAttribute('aria-busy');
  button.removeAttribute('aria-label');
  delete button.dataset.choiceBusy;
}
function animateInvestmentButtonToTitle(button, plan, original) {
  const start = button.getBoundingClientRect();
  const ghost = button.cloneNode(false);
  ghost.classList.remove('is-loading', 'is-success', 'investment-choice-morph');
  ghost.classList.add('investment-choice-shared');
  ghost.removeAttribute('data-action');
  ghost.removeAttribute('data-id');
  ghost.disabled = true;
  ghost.tabIndex = -1;
  ghost.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.textContent = plan.name;
  ghost.append(label);
  const buttonStyle = getComputedStyle(button);
  ghost.style.left = `${start.left}px`;
  ghost.style.top = `${start.top}px`;
  ghost.style.width = `${start.width}px`;
  ghost.style.height = `${start.height}px`;
  ghost.style.background = buttonStyle.background;
  ghost.style.color = buttonStyle.color;
  ghost.style.border = buttonStyle.border;
  ghost.style.borderRadius = buttonStyle.borderRadius;
  ghost.style.font = buttonStyle.font;
  document.body.append(ghost);
  resetInvestmentChoiceButton(button, original);
  openInvestmentModal(plan.id);
  const target = $('#investment-hero-title');
  if (!target) {
    ghost.remove();
    return;
  }
  target.style.opacity = '0';
  const range = document.createRange();
  range.selectNodeContents(target);
  const end = range.getBoundingClientRect();
  const titleStyle = getComputedStyle(target);
  const finish = () => {
    ghost.remove();
    target.style.opacity = '';
  };
  if (typeof ghost.animate !== 'function') {
    window.setTimeout(finish, 420);
    return;
  }
  const motion = ghost.animate([{
    left: `${start.left}px`,
    top: `${start.top}px`,
    width: `${start.width}px`,
    height: `${start.height}px`,
    borderRadius: buttonStyle.borderRadius,
    backgroundColor: buttonStyle.backgroundColor,
    color: buttonStyle.color,
    fontSize: buttonStyle.fontSize,
    borderColor: buttonStyle.borderColor
  }, {
    left: `${end.left}px`,
    top: `${end.top}px`,
    width: `${end.width}px`,
    height: `${end.height}px`,
    borderRadius: '3px',
    backgroundColor: 'transparent',
    color: titleStyle.color,
    fontSize: titleStyle.fontSize,
    borderColor: 'transparent'
  }], {
    duration: 420,
    easing: 'cubic-bezier(.2,.75,.25,1)',
    fill: 'forwards'
  });
  motion.onfinish = finish;
}
async function animateInvestmentChoice(button, planId) {
  var _window$matchMedia, _window;
  const plan = plans.find(item => item.id === planId);
  if (!plan || button.disabled || button.dataset.choiceBusy === 'true') return;
  const original = {
    html: button.innerHTML,
    className: button.className,
    disabled: button.disabled,
    minWidth: button.style.minWidth
  };
  button.style.minWidth = `${button.getBoundingClientRect().width}px`;
  button.dataset.choiceBusy = 'true';
  button.setAttribute('aria-label', `Preparing ${plan.name}`);
  button.classList.add('investment-choice-morph');
  setButtonLoading(button, true);
  await new Promise(resolve => window.setTimeout(resolve, 250));
  setButtonLoading(button, false);
  button.disabled = true;
  button.classList.add('is-success');
  button.setAttribute('aria-busy', 'false');
  button.setAttribute('aria-label', `${plan.name} selected`);
  button.innerHTML = `<span class="investment-choice-check" aria-hidden="true">${I('check')}</span><span class="investment-choice-status" role="status">Plan ready</span>`;
  await new Promise(resolve => window.setTimeout(resolve, 1200));
  if ((_window$matchMedia = (_window = window).matchMedia) !== null && _window$matchMedia !== void 0 && _window$matchMedia.call(_window, '(prefers-reduced-motion: reduce)').matches) {
    resetInvestmentChoiceButton(button, original);
    openInvestmentModal(plan.id);
    return;
  }
  animateInvestmentButtonToTitle(button, plan, original);
}
function updateInvestmentQuote() {
  const box = $('#investment-quote');
  if (!box) return;
  const plan = plans.find(p => p.id === $('#plan-choice').value) || plans[0];
  const amount = moneyCents($('#money-amount').value) || 0;
  const daily = dailyInterestCents(amount, plan.rateBps);
  const hero = $('.investment-modal-hero');
  if (hero) {
    hero.className = `investment-modal-hero investment-modal-hero-${plan.id}`;
    hero.dataset.planId = plan.id;
    $('#investment-hero-title').textContent = plan.name;
    $('#investment-hero-description').textContent = plan.description;
    $('#investment-hero-rate').textContent = rateLabel(plan.rateBps);
    $('#investment-hero-days').textContent = `${plan.days} days`;
    $('#investment-hero-image').src = `/assets/${investmentPlanImages[plan.id]}`;
  }
  box.innerHTML = `<div class="investment-quote investment-modal-quote"><div><span>Daily interest</span><strong>${cash(daily)}</strong></div><div><span>Term interest</span><strong>${cash(daily * plan.days)}</strong></div></div>`;
}
async function refreshInvestmentEarnings() {
  if (document.visibilityState === 'hidden') return;
  let changed = false;
  if (native && state.user) {
    try {
      var _next$user, _state$user, _next$user2, _state$user2;
      const next = await api('state');
      changed = JSON.stringify(next.wallet) !== JSON.stringify(state.wallet) || JSON.stringify(next.wallet_requests) !== JSON.stringify(state.wallet_requests) || next.transactions.length !== state.transactions.length || ((_next$user = next.user) === null || _next$user === void 0 ? void 0 : _next$user.is_admin) !== ((_state$user = state.user) === null || _state$user === void 0 ? void 0 : _state$user.is_admin) || !next.user;
      if (((_next$user2 = next.user) === null || _next$user2 === void 0 ? void 0 : _next$user2.is_admin) !== ((_state$user2 = state.user) === null || _state$user2 === void 0 ? void 0 : _state$user2.is_admin)) clearAdminCache();
      state = next;
    } catch {
      return;
    }
  }
  if (changed && !currentModal && ['dashboard', 'wallet', 'investments', 'admin'].includes(route())) render();
}
document.addEventListener('input', event => {
  if (event.target.id === 'money-amount') {
    formatMoneyInput(event.target);
    updateInvestmentQuote();
  }
});
document.addEventListener('change', event => {
  if (event.target.id === 'plan-choice' && $('#investment-quote')) {
    const plan = plans.find(p => p.id === event.target.value),
      amount = moneyCents($('#money-amount').value);
    if (amount < plan.min || plan.max !== null && amount > plan.max) $('#money-amount').value = String(plan.min / 100);
    formatMoneyInput($('#money-amount'));
    $('#investment-plan-range').textContent = investmentPlanRangeLabel(plan);
    updateInvestmentQuote();
  }
});
