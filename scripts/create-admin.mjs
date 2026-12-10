// Creates the first admin account (run once): npm run admin:create
// Asks for the name, email (used as the admin username) and password in the terminal.
// The password is never shown or saved to a file.
import readline from "node:readline";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import { dbSsl } from "../prisma/db-ssl.mjs";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret, DIRECT_URL, DATABASE_URL } = process.env;
if (!url || !secret || !(DIRECT_URL || DATABASE_URL)) {
  console.error("ناقص: تأكد من NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SECRET_KEY و DIRECT_URL داخل .env.local");
  process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, res));
const askHidden = (q) =>
  new Promise((res) => {
    const write = rl._writeToOutput.bind(rl);
    rl._writeToOutput = (s) => write(s.startsWith(q) ? q : "*");
    rl.question(q, (a) => {
      rl._writeToOutput = write;
      process.stdout.write("\n");
      res(a);
    });
  });

const fullName = (await ask("اسم الأدمن: ")).trim();
const email = (await ask("البريد الإلكتروني (هو اسم المستخدم للأدمن): ")).trim().toLowerCase();
const password = await askHidden("كلمة المرور (8 أحرف أو أكثر): ");
const confirm = await askHidden("أعد كتابة كلمة المرور: ");
rl.close();

if (!fullName) throw new Error("الاسم مطلوب");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("البريد الإلكتروني غير صحيح");
if (password.length < 8) throw new Error("كلمة المرور قصيرة");
if (password !== confirm) throw new Error("كلمتا المرور غير متطابقتين");

const supabase = createClient(url, secret, { auth: { persistSession: false } });
const { data, error } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
});
if (error) throw new Error("تعذّر إنشاء الحساب: " + error.message);

const db = new pg.Client({ connectionString: DIRECT_URL || DATABASE_URL, ssl: dbSsl });
await db.connect();
try {
  await db.query(
    `INSERT INTO "Profile" (id, role, "fullName", username, "updatedAt") VALUES ($1, 'ADMIN', $2, $3, now())`,
    [data.user.id, fullName, email],
  );
} catch (e) {
  await supabase.auth.admin.deleteUser(data.user.id);
  throw e;
} finally {
  await db.end();
}
console.log(`تم ✓  حساب الأدمن جاهز. سجّل دخول بـ ${email} وكلمة المرور اللي اخترتها.`);
