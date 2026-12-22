try { process.loadEnvFile(); } catch {}
const { run } = await import('./db.js');
const { hashPassword } = await import('./auth.js');
const [email, password] = process.argv.slice(2);
if (!email || !password || password.length < 8) {
  console.log('Usage: npm run reset-password -- user@email.com newpassword (8+ characters)');
  process.exit(1);
}
const r = run('UPDATE users SET pass=? WHERE email=?', hashPassword(password), email.toLowerCase());
if (r.changes) run('DELETE FROM sessions WHERE user_id=(SELECT id FROM users WHERE email=?)', email.toLowerCase());
console.log(r.changes ? 'Password updated.' : 'No account with that email.');
