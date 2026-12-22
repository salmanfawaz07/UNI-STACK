# UniStack

Student platform: calculators, assignment writer, resume builder, Academic Vault, Project Lab,
opportunities, affiliate store, student dashboard, admin panel and UniStack Pro payments.

No npm packages. Only Node.js **22.13 or newer**.

## Run on your computer (Windows, Mac, Linux)
1. Install Node.js 22 LTS or newer from nodejs.org.
2. Unzip, open the folder in VS Code, open the terminal.
3. Copy `.env.example` to `.env`. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
4. `npm start`, then open http://localhost:3000
5. Log in with the admin account and click **Admin**.

If you leave `ADMIN_PASSWORD` empty, a random one is printed in the terminal once, on first start.
`npm test` runs the automated tests.

## First things to do in Admin
| Tab | What to do |
|---|---|
| Settings | UPI ID, Amazon Associate tag, contact email, prices, announcement |
| Subjects | Check the starter subjects against your syllabus; add the rest (or Import CSV) |
| Resources | Upload PDFs or add links, per subject |
| Projects | Add more, or Import CSV (press *CSV template* for the columns) |
| Products | Replace the two sample search links with your real affiliate links |
| Opportunities | Add internships and hackathons (hidden automatically after the deadline) |
| Payments | Approve UPI payments after matching the UTR in your bank statement |

## Payments
- **UPI (no company needed):** set the UPI ID in Admin > Settings. Students submit the UTR, you approve.
- **Razorpay (automatic):** complete Razorpay's KYC, put `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`
  in `.env`, restart. Test with test-mode keys first. A payment is activated when the student's browser
  returns it to the site; if someone pays and closes the tab, grant Pro in Admin > Users after checking
  the Razorpay dashboard. Add a Razorpay webhook before you have many customers.

## Go live
Use any host that runs Node or Docker **with a persistent disk** (a VPS, Render or Railway with a volume).
Do not use serverless hosting: the database is a file and would be lost.

Set: `NODE_ENV=production`, `SITE_URL=https://yourdomain`, `TRUST_PROXY=1`, `DATA_DIR=/data` (the disk),
`ADMIN_EMAIL`, `ADMIN_PASSWORD`. HTTPS is required in production (login cookies are Secure).

Docker: `docker build -t unistack . && docker run -p 3000:3000 -v unistack:/data --env-file .env unistack`
(remove `DATA_DIR` from `.env` for Docker).

**Backups:** copy the whole `data` folder daily, with the server stopped or using `sqlite3 .backup`.

## Not included yet
Email verification, forgot-password email, and the Razorpay webhook. Add these as you grow.
Until then, reset a forgotten password with `npm run reset-password -- user@email.com newpassword`.

## Revenue path: the Semester Pass
Free tools bring students in. Pro (₹149 per semester, ₹249 per year) sells during project and placement season.

1. **Month 1:** launch in one college. Fill the vault for one branch and regulation completely.
2. **Month 2:** one student ambassador per branch; share the attendance and marks calculators before exams.
3. **Month 3:** push Pro when project titles are due. Improve blueprints with report outlines and viva questions.
4. **Then:** repeat college by college.

Illustration, not a forecast: 2,000 active students × 4% paying × ₹149 = ₹11,920 per semester.
Affiliate income is a small bonus. Keep vault notes free, and only upload material you have permission to share.

## Layout
    server/   API, accounts, database, payments, starter content
    public/   the website (plain HTML, CSS, JavaScript)
    test/     API tests
    data/     created on first run: database and uploads
