function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function previewHtml(state) {
  const email = escapeHtml(state.email || '');
  const isOtp = state.step === 'otp';
  const isSuccess = state.step === 'success';
  const otpMarkup = isOtp ? `
    <a class="back" href="#" id="back"><span aria-hidden="true">&#8592;</span> Back</a>
    <div class="form-kicker">ONE LAST STEP</div>
    <h1>Check your device</h1>
    <p class="subtitle">We sent a sign-in approval to <strong>${email}</strong> and your trusted device.</p>
    <div class="push-card" role="status" aria-live="polite">
      <div class="push-icon" aria-hidden="true">&#10003;</div>
      <div><strong>Mom&rsquo;s Touch sign-in</strong><span>Approve to sign in to your member account</span></div>
      <div class="push-time">now</div>
    </div>
    <div class="divider"><span>or enter the 6-digit code</span></div>
    <form id="otp-form" novalidate>
      <fieldset>
        <legend>Verification code</legend>
        <div class="otp-grid" aria-label="6-digit verification code">
          ${Array.from({length: 6}, (_, i) => `<input class="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="1" aria-label="Digit ${i + 1}" />`).join('')}
        </div>
        <p class="error" id="error" role="alert"></p>
        <button class="primary" type="submit">Verify &amp; sign in</button>
      </fieldset>
    </form>
    <p class="resend">Didn&rsquo;t receive it? <button type="button" id="resend">Send again</button></p>
  ` : isSuccess ? `
    <div class="success-icon" aria-hidden="true">&#10003;</div>
    <div class="form-kicker">SIGN-IN COMPLETE</div>
    <h1>Welcome back.</h1>
    <p class="subtitle">Your identity was verified successfully.</p>
    <button class="primary" type="button" id="continue">Continue to member space</button>
    <button class="text-button" type="button" id="again">Preview again</button>
  ` : `
    <div class="form-kicker">MOM&rsquo;S TOUCH MEMBERS CLUB</div>
    <h1>Welcome back.</h1>
    <p class="subtitle">Sign in securely with your registered device.</p>
    <form id="email-form" novalidate>
      <fieldset>
        <label for="email">Email address</label>
        <input id="email" name="email" type="email" autocomplete="username" placeholder="you@example.com" value="${email}" required />
        <p class="error" id="error" role="alert"></p>
        <button class="primary" type="submit">Continue with push <span aria-hidden="true">&#8594;</span></button>
      </fieldset>
    </form>
    <p class="help">No push received? You can enter the code sent by email or SMS.</p>
  `;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Mom's Touch OTP Login Preview</title>
  <style>
    :root { color-scheme: light; --gold:#f6b91b; --ink:#302a24; --navy:#203657; --muted:#77717b; --paper:#fbf8f4; }
    * { box-sizing:border-box; }
    body { margin:0; min-height:100vh; display:grid; place-items:center; background:#eee7df; color:var(--ink); font-family:Arial,Helvetica,sans-serif; }
    .phone { width:min(430px,100vw); min-height:min(760px,100vh); background:linear-gradient(180deg,#fffaf1 0,#fbf8f4 42%,#f7f2ec 100%); overflow:hidden; box-shadow:0 20px 60px #4a351b24; }
    .hero { height:176px; position:relative; display:flex; align-items:flex-start; padding:24px 28px; background:radial-gradient(ellipse at 78% 58%,#ffd96c 0,#ffc13d 52%,#edb12e 100%); }
    .brand { width:164px; height:28px; border-radius:4px; background:#fff7dc; color:#cf2919; display:grid; place-items:center; font-weight:900; letter-spacing:-1px; box-shadow:0 5px 14px #8d570b18; }
    .hero h2 { position:absolute; left:28px; bottom:22px; margin:0; width:210px; font-size:27px; line-height:.98; letter-spacing:-1.2px; }
    .hero-art { position:absolute; right:-10px; bottom:-38px; width:190px; height:190px; border-radius:50%; background:radial-gradient(circle at 55% 45%,#f8a 0 15%,#e54 16% 18%,#c72 19% 21%,#f1a72d 22% 56%,#edb12e 57%); opacity:.55; }
    .card { min-height:584px; margin:-18px 12px 0; position:relative; z-index:2; border-radius:24px 24px 0 0; background:#fffdfb; padding:28px 24px 24px; border:1px solid #fff; box-shadow:0 -5px 20px #70471910; }
    .back { display:inline-flex; align-items:center; gap:7px; color:#696571; text-decoration:none; font-size:13px; margin-bottom:18px; }
    .form-kicker { color:#946006; font-size:10px; font-weight:800; letter-spacing:.13em; margin:4px 0 10px; }
    h1 { margin:0; font-size:34px; line-height:1.05; letter-spacing:-1.3px; }
    .subtitle { margin:8px 0 18px; color:var(--muted); font-size:13px; line-height:1.5; }
    fieldset { border:0; margin:0; padding:0; min-width:0; }
    label, legend { display:block; font-size:13px; font-weight:700; margin-bottom:7px; }
    input { width:100%; height:50px; border:1px solid #d7d0ca; border-radius:12px; background:#fff; color:var(--ink); padding:0 15px; font-size:16px; outline:none; }
    input:focus { border-color:#9c711d; box-shadow:0 0 0 3px #f6b91b38; }
    .primary { width:100%; min-height:51px; margin-top:16px; border:0; border-radius:15px; background:linear-gradient(180deg,#30486c,#172945); color:#ffd052; font-size:15px; font-weight:800; cursor:pointer; box-shadow:0 7px 13px #523d2324; }
    .primary:active { transform:translateY(1px); }
    .help { text-align:center; color:#91898c; font-size:12px; line-height:1.5; margin-top:18px; }
    .error { min-height:18px; margin:7px 0 0; color:#b23a32; font-size:12px; }
    .push-card { display:grid; grid-template-columns:42px 1fr auto; gap:10px; align-items:center; margin:14px 0 16px; padding:12px; border:1px solid #e5ded6; border-radius:16px; background:#fff; box-shadow:0 5px 16px #70471910; }
    .push-icon, .success-icon { width:38px; height:38px; display:grid; place-items:center; border-radius:50%; background:#fff1bd; color:#7e5a05; font-weight:900; }
    .push-card strong, .push-card span { display:block; }
    .push-card strong { font-size:13px; }
    .push-card span { margin-top:3px; color:#77717b; font-size:11px; }
    .push-time { align-self:start; color:#aaa2a0; font-size:10px; }
    .divider { display:flex; align-items:center; gap:10px; color:#9a9290; font-size:11px; margin:18px 0 12px; }
    .divider::before,.divider::after { content:''; height:1px; flex:1; background:#ece6df; }
    .otp-grid { display:grid; grid-template-columns:repeat(6,1fr); gap:7px; }
    .otp { height:52px; padding:0; text-align:center; font-size:22px; font-weight:800; }
    .resend { text-align:center; color:#77717b; font-size:12px; margin:15px 0 0; }
    .resend button,.text-button { border:0; background:none; color:#946006; font-weight:700; cursor:pointer; }
    .success-icon { width:64px; height:64px; margin:42px auto 20px; font-size:28px; }
    .success-icon + .form-kicker { text-align:center; }
    .success-icon ~ h1,.success-icon ~ .subtitle { text-align:center; }
    .text-button { display:block; margin:12px auto 0; padding:8px; }
  </style>
</head>
<body>
  <main class="phone">
    <header class="hero">
      <div class="brand">MOM&rsquo;S TOUCH</div>
      <h2>Good things.<br>A personal touch.</h2>
      <div class="hero-art" aria-hidden="true"></div>
    </header>
    <section class="card" aria-live="polite">${otpMarkup}</section>
  </main>
  <script>
    const refresh = () => location.reload();
    const emailForm = document.getElementById('email-form');
    if (emailForm) {
      emailForm.addEventListener('submit', async event => {
        event.preventDefault();
        const email = document.getElementById('email').value;
        const error = document.getElementById('error');
        const response = await fetch('/api/send', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email}) });
        const data = await response.json();
        if (!response.ok) { error.textContent = data.message; return; }
        refresh();
      });
    }
    const back = document.getElementById('back');
    if (back) back.addEventListener('click', async event => {
      event.preventDefault();
      await fetch('/api/back', { method:'POST' });
      refresh();
    });
    const inputs = [...document.querySelectorAll('.otp')];
    inputs.forEach((input, index) => {
      input.addEventListener('input', () => {
        input.value = input.value.replace(/\\D/g,'').slice(-1);
        if (input.value && inputs[index + 1]) inputs[index + 1].focus();
      });
      input.addEventListener('keydown', event => {
        if (event.key === 'Backspace' && !input.value && inputs[index - 1]) inputs[index - 1].focus();
      });
      input.addEventListener('paste', event => {
        const digits = (event.clipboardData || window.clipboardData).getData('text').replace(/\\D/g,'').slice(0,6);
        if (!digits) return;
        event.preventDefault();
        digits.split('').forEach((digit, i) => { if (inputs[i]) inputs[i].value = digit; });
        (inputs[Math.min(digits.length,6)-1] || inputs[0]).focus();
      });
    });
    const otpForm = document.getElementById('otp-form');
    if (otpForm) otpForm.addEventListener('submit', async event => {
      event.preventDefault();
      const otp = inputs.map(input => input.value).join('');
      const response = await fetch('/api/verify', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({otp}) });
      const data = await response.json();
      if (!response.ok) { document.getElementById('error').textContent = data.message; return; }
      refresh();
    });
    const resend = document.getElementById('resend');
    if (resend) resend.addEventListener('click', () => {
      resend.textContent = 'New code sent';
      resend.disabled = true;
    });
    const again = document.getElementById('again');
    if (again) again.addEventListener('click', async () => {
      await fetch('/api/back', { method:'POST' });
      refresh();
    });
  </script>
</body>
</html>`;
}
