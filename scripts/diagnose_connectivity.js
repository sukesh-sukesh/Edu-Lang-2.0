// scripts/diagnose_connectivity.js
import fs from 'fs';
import dns from 'dns';
import { createClient } from '@supabase/supabase-js';

// Parse .env safely
const envContent = fs.readFileSync('.env', 'utf8');
const env = {};
envContent.split(/\r?\n/).forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
});

console.log('--- Configuration Diagnostic ---');
console.log('VITE_SUPABASE_URL configured:', Boolean(env.VITE_SUPABASE_URL));
console.log('VITE_SUPABASE_PUBLISHABLE_KEY configured:', Boolean(env.VITE_SUPABASE_PUBLISHABLE_KEY));
console.log('VITE_SUPABASE_PROJECT_ID configured:', Boolean(env.VITE_SUPABASE_PROJECT_ID));
console.log('GEMINI_API_KEY configured:', Boolean(env.GEMINI_API_KEY));

if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  console.error('Error: Supabase credentials missing in .env');
  process.exit(1);
}

// Normalize URL if protocol is missing
let normalizedUrl = env.VITE_SUPABASE_URL;
if (normalizedUrl.startsWith('//')) {
  normalizedUrl = `https:${normalizedUrl}`;
} else if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
  normalizedUrl = `https://${normalizedUrl}`;
}

const parsed = new URL(normalizedUrl);

// 1. DNS Resolution
await new Promise((resolve) => {
  dns.lookup(parsed.hostname, (err, address, family) => {
    if (err) {
      console.error('1. DNS Lookup FAILED:', parsed.hostname, err.code, err.message);
    } else {
      console.log('1. DNS Lookup SUCCESS:', parsed.hostname, '->', address, `(IPv${family})`);
    }
    resolve();
  });
});

// 2. Auth Health Probe
try {
  const authHealthUrl = `${normalizedUrl.replace(/\/$/, '')}/auth/v1/health`;
  const res = await fetch(authHealthUrl, {
    headers: { 'apikey': env.VITE_SUPABASE_PUBLISHABLE_KEY },
  });
  console.log('2. Auth Health Endpoint Status:', res.status, res.statusText);
  if (res.ok) {
    const data = await res.json();
    console.log('   Health response:', JSON.stringify(data));
  }
} catch (err) {
  console.error('2. Auth Health Probe FAILED:', err.message);
}

// 3. Supabase JS Client: Signup, Login, and Session Restoration
try {
  const supabase = createClient(normalizedUrl, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const testEmail = `edulang_tester_${Date.now()}@gmail.com`;
  const testPassword = 'Password_Test_123!';

  console.log('\n3. Testing Signup with test account:', testEmail);
  const signUpRes = await supabase.auth.signUp({
    email: testEmail,
    password: testPassword,
  });

  if (signUpRes.error) {
    console.error('   Signup Error:', signUpRes.error.status, signUpRes.error.message);
  } else {
    console.log('   Signup SUCCESS! User ID:', signUpRes.data.user?.id);
    console.log('   Email confirmed status:', signUpRes.data.user?.email_confirmed_at ? 'Confirmed' : 'Unconfirmed / Pending');
    console.log('   Session returned on signup:', Boolean(signUpRes.data.session));
  }

  // 4. Test Sign In
  console.log('\n4. Testing Sign In with password...');
  const signInRes = await supabase.auth.signInWithPassword({
    email: testEmail,
    password: testPassword,
  });

  if (signInRes.error) {
    console.error('   Sign-in Error:', signInRes.error.status, signInRes.error.message);
  } else {
    console.log('   Sign-in SUCCESS! User ID:', signInRes.data.user?.id);
    console.log('   Session Access Token Present:', Boolean(signInRes.data.session?.access_token));
    console.log('   Token expires at:', signInRes.data.session?.expires_at);

    // 5. Test getUser() to verify session validity
    const userRes = await supabase.auth.getUser(signInRes.data.session.access_token);
    if (userRes.error) {
      console.error('   Session verification Error:', userRes.error.message);
    } else {
      console.log('5. Session Token Verification SUCCESS! User email confirmed:', userRes.data.user?.email);
    }
  }

  // 6. Test Database tables reachability
  console.log('\n6. Testing Database Tables / Schema Reachability...');
  const tables = ['profiles', 'study_sessions', 'study_resources', 'session_artifacts', 'translations'];
  for (const table of tables) {
    const { data: _tData, error: tErr } = await supabase.from(table).select('*').limit(1);
    if (tErr) {
      console.log(`   Table [${table}]: Status -> ${tErr.code || tErr.message} (${tErr.message})`);
    } else {
      console.log(`   Table [${table}]: Status -> EXISTS & ACCESSIBLE`);
    }
  }

} catch (err) {
  console.error('Supabase Client Test Error:', err);
}
