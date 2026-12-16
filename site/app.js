import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, BUCKET, LINK_SECONDS } from './config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = (id) => document.getElementById(id);
const views = ['auth-view', 'reset-view', 'files-view'];

function show(view) {
  for (const v of views) $(v).hidden = v !== view;
}

function say(text, kind = 'error') {
  const m = $('message');
  m.textContent = text;
  m.className = kind;
  m.hidden = !text;
}

// Turn Supabase errors into messages members can act on.
function explain(error) {
  const msg = error?.message ?? String(error);
  if (/Database error saving new user|INVALID_INVITE_CODE/i.test(msg)) {
    return 'Onjuiste uitnodigingscode. Vraag de code na bij het bestuur.';
  }
  if (/Invalid login credentials/i.test(msg)) return 'E-mail of wachtwoord klopt niet.';
  if (/Email not confirmed/i.test(msg)) return 'Bevestig eerst je e-mailadres via de link in je mail.';
  if (/already registered/i.test(msg)) return 'Dit e-mailadres heeft al een account. Log in of reset je wachtwoord.';
  if (/Password should be/i.test(msg)) return 'Kies een wachtwoord van minstens 8 tekens.';
  return msg;
}

// Disable a form's button while a request runs.
async function busy(form, fn) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await fn();
  } catch (error) {
    say(explain(error));
  } finally {
    button.disabled = false;
  }
}

// Tabs ----------------------------------------------------------------------
for (const tab of document.querySelectorAll('[data-tab]')) {
  tab.addEventListener('click', () => {
    for (const t of document.querySelectorAll('[data-tab]')) {
      t.setAttribute('aria-selected', String(t === tab));
    }
    for (const panel of document.querySelectorAll('[data-panel]')) {
      panel.hidden = panel.dataset.panel !== tab.dataset.tab;
    }
    say('');
  });
}

// Log in --------------------------------------------------------------------
$('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  busy(f, async () => {
    const { error } = await supabase.auth.signInWithPassword({
      email: f.email.value.trim(),
      password: f.password.value,
    });
    if (error) throw error;
    say('');
  });
});

// Sign up with invite code ---------------------------------------------------
$('signup-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  busy(f, async () => {
    const { data, error } = await supabase.auth.signUp({
      email: f.email.value.trim(),
      password: f.password.value,
      options: {
        // Checked server-side by the trigger in supabase/setup.sql.
        data: { invite_code: f.invite.value.trim() },
        emailRedirectTo: location.origin + location.pathname,
      },
    });
    if (error) throw error;
    f.reset();
    if (!data.session) {
      say('Account aangemaakt. Bevestig je e-mailadres via de link in je mail en log daarna in.', 'ok');
    }
  });
});

// Forgotten password ---------------------------------------------------------
$('forgot').addEventListener('click', async () => {
  const email = $('login-form').email.value.trim();
  if (!email) {
    say('Vul eerst je e-mailadres in.');
    return;
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: location.origin + location.pathname,
  });
  if (error) say(explain(error));
  else say('Als dit adres een account heeft, ontvang je een mail om je wachtwoord te resetten.', 'ok');
});

$('reset-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  busy(f, async () => {
    const { error } = await supabase.auth.updateUser({ password: f.password.value });
    if (error) throw error;
    f.reset();
    say('Wachtwoord opgeslagen.', 'ok');
    recovering = false;
    render(await currentSession());
  });
});

// Log out --------------------------------------------------------------------
$('logout').addEventListener('click', async () => {
  await supabase.auth.signOut();
  say('');
});

// Songbook files -------------------------------------------------------------
async function loadFiles() {
  const list = $('files');
  list.replaceChildren();
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .list('', { sortBy: { column: 'name', order: 'asc' } });
  if (error) {
    say(explain(error));
    return;
  }
  const pdfs = (data ?? []).filter((f) => f.name.toLowerCase().endsWith('.pdf'));
  if (!pdfs.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Nog geen bundels geüpload.';
    list.append(li);
    return;
  }
  for (const file of pdfs) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = file.name.replace(/\.pdf$/i, ''); // textContent: never parsed as HTML
    button.addEventListener('click', () => openFile(file.name, button));
    li.append(button);
    list.append(li);
  }
}

// Fetch a short-lived link on click, so links can't be copied and shared for long.
async function openFile(name, button) {
  button.disabled = true;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(name, LINK_SECONDS);
  button.disabled = false;
  if (error) say(explain(error));
  else location.assign(data.signedUrl);
}

// Session handling -----------------------------------------------------------
let recovering = false;

async function currentSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

function render(session) {
  if (recovering) {
    show('reset-view');
  } else if (session) {
    $('who').textContent = session.user.email;
    show('files-view');
    loadFiles();
  } else {
    show('auth-view');
  }
}

// Fires once on load (INITIAL_SESSION) and on every login, logout and recovery link.
supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'TOKEN_REFRESHED') return;
  if (event === 'PASSWORD_RECOVERY') recovering = true;
  // Defer: Supabase advises against awaiting its own calls inside this callback.
  setTimeout(() => render(session), 0);
});
