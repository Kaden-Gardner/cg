# Captain G's

The Captain G's website and crew deck. Customers browse the menu and send a pickup order. They pay at the truck. The crew deck is the private side for the tablet and for Kaden: live tickets, inventory, recipes, reports, photos, and the menu.

## What you need accounts for

- A free [GitHub](https://github.com) account, to store the project.
- A [Vercel](https://vercel.com) account, to put the site on the internet. The Hobby plan is enough to start.
- A Postgres database. The simplest path is **Neon** (there is a free tier) or **Vercel Postgres** from the Vercel Marketplace. This is required.
- **Vercel Blob** (from the Vercel dashboard, Storage → Blob) if you want uploaded photos to stay on the live site. Without it, photo uploads only last on your own computer.
- **Resend** or any email host that gives you SMTP, if you want new-order emails and password-reset emails. The site still runs without email. A manager can reset passwords from the crew deck.
- A **Google Cloud** OAuth client only if you later turn on Google sign-in. Leave it off at first.

## Put the folder on GitHub

You do this yourself. Nothing here is already on GitHub.

**From the GitHub website**

1. On GitHub, click **New repository**. Name it something like `captain-gs`. Leave it empty (no README, no .gitignore).
2. On your computer, unzip `captain-gs-site.zip`.
3. On the new GitHub repo page, choose **uploading an existing file**.
4. Drag the unzipped files in, including the folders `src`, `prisma`, `public`, and the file `package.json`. Do not upload `node_modules` or `.env`.
5. Click **Commit changes**.

**From GitHub Desktop**

1. Install [GitHub Desktop](https://desktop.github.com).
2. File → Add local repository, and choose the unzipped folder. If it says this is not a Git repo, click **create a repository** here.
3. Publish the repository to your GitHub account.

## Import it into Vercel

1. In Vercel, click **Add New… → Project**.
2. Import the GitHub repository you just made.
3. Framework preset should say **Next.js**. Leave the build command as `npm run build`. That command creates the database tables before it builds the site.
4. Do not deploy yet. Add the database and the environment variables first (next section), then deploy.

## Add the database

1. In the Vercel project, open **Storage** (or the Marketplace) and create **Neon** or **Vercel Postgres**.
2. Connect it to this project. Vercel will add `DATABASE_URL` for you.
3. If you created the database on Neon's own site instead, copy the connection string into a Vercel environment variable named `DATABASE_URL`.

## Environment variables

In Vercel: **Settings → Environment Variables**. Add these for Production (and Preview, if you use it).

| Name | Required | What to put |
| --- | --- | --- |
| `DATABASE_URL` | Yes | The Postgres connection string. Vercel often fills this in for you. |
| `AUTH_SECRET` | Yes | A long random string. On a Mac or Linux terminal: `openssl rand -base64 32` |
| `AUTH_URL` | Yes, for password emails | Your live address, like `https://order.yourdomain.com` |
| `SEED_MANAGER_EMPLOYEE_ID` | Yes, once | The first manager's ID, for example `CAPTAIN` |
| `SEED_MANAGER_NAME` | Yes, once | The name shown on the crew deck |
| `SEED_MANAGER_EMAIL` | Yes, once | The manager's email |
| `SEED_MANAGER_PASSWORD` | Yes, once | At least 8 characters. Change it after the first sign-in. |
| `BLOB_READ_WRITE_TOKEN` | Yes, for photos on Vercel | From the Vercel Blob store you created |
| `RESEND_API_KEY` and `EMAIL_FROM` | Only for email | From [Resend](https://resend.com). `EMAIL_FROM` must be an address Resend lets you send from. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Instead of Resend | Use these if you already have mailbox SMTP. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Only for phone push alerts | See below. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` | Only for text-message sign-in | See below. Until all three are set, crew sign-in stays password-only. |
| `AUTH_GOOGLE_ENABLED` | No | Leave as `false`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | No | Only if you turn Google sign-in on. |

The first visit after a successful deploy creates the menu, the starter inventory, the recipes, and the first manager. That happens only when those tables are empty, so later edits are not overwritten.

You can also seed from your computer once `DATABASE_URL` points at the hosted database:

```bash
npm install
npx prisma migrate deploy
npm run db:seed
```

## Point a domain at it

1. In Vercel, open the project → **Settings → Domains**.
2. Add your domain, for example `order.yourdomain.com`.
3. Vercel shows DNS records. At the place you bought the domain, add the records Vercel lists (usually an A record or a CNAME).
4. Wait until Vercel says the domain is valid. Then set `AUTH_URL` to that exact `https://` address and redeploy.

## Sign in and add the crew

1. Open the site.
2. Go to the crew deck by tapping the logo in the header **five times quickly**, or by tapping the faint anchor at the bottom right of the footer. The little **△** under the menu is the Bermuda menu, not the crew deck.
3. Sign in with `SEED_MANAGER_EMPLOYEE_ID` and `SEED_MANAGER_PASSWORD`.
4. Open **Team** and add each employee: Employee ID, name, email, mobile phone, and a password. Role is Crew or Manager. The phone is what receives the sign-in text.
5. Open **Settings** and set the sales tax rate, when stock should be deducted, the delivery-app links, and each channel's fees.
6. Open **Menu** to change sale prices, including Double Decker, Paradise Combo, Mini Meal, and bacon.
7. Open **Recipes** if a menu item should use different amounts of inventory.

Delivery buttons on the public site stay hidden until you paste a URL in Settings.

## Text-message sign-in (Twilio Verify)

Crew sign-in asks for a 6-digit text code after the employee ID and password, once Twilio is configured. The code expires in 10 minutes. Each person can be sent 3 codes in 10 minutes, and each code allows 5 tries.

1. In [Twilio](https://www.twilio.com), create an account and a **Verify** service.
2. In Vercel, open the `cg` project → **Settings → Environment Variables**. Add these three for Production (and Preview, if you use it), then redeploy:
   - `TWILIO_ACCOUNT_SID`
   - `TWILIO_AUTH_TOKEN`
   - `TWILIO_VERIFY_SERVICE_SID`
3. In the crew deck, open **Team** and save a mobile number for each person. A 10-digit US number is enough.

Until every one of those three variables is set, nobody is locked out: sign-in stays employee ID and password, and managers see a banner that says SMS verification isn't active yet.

If the keys are set and a manager has no phone on file, that manager can still sign in with a password and sees a warning to add their number. Anyone else without a phone is asked to have a manager add it. They are not signed in.

Customers do not use this. Customer accounts are email and password, plus an 8-digit code. Points are awarded and redeemed by the crew at the truck, from that code. Online checkout does not spend points. Closing an account erases the email and login and keeps the orders and points history on that code. The code is then closed.

Order tickets are 4-digit hex numbers, `0000` through `FFFF`. Any signed-in crew member can delete one order after a confirm. A manager can delete selected orders or every order by typing `DELETE` or `DELETE ALL`. Wiping every order sets the next ticket back to `0000`. Settings has the same reset.

## Phone alerts (optional)

On your computer, in the project folder:

```bash
npx web-push generate-vapid-keys
```

Put the public key, private key, and a `mailto:you@email.com` subject into the three `VAPID_` variables, then redeploy. On the crew board, tap **Phone alerts** and allow notifications. The in-app chime is separate and does not need these keys.

## Google sign-in (optional, off by default)

1. In Google Cloud, create an OAuth client. Authorized redirect URI: `https://your-domain/api/auth/callback/google`.
2. Set `AUTH_GOOGLE_ENABLED` to `true`, plus `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
3. The Google account's email must already belong to an active employee. Anyone else is turned away.

The Employee ID and password login keeps working either way.

## Money math

- **Gross sales** are menu prices, before tax.
- **Sales tax** is the tax rate times gross sales.
- **Channel fees** are that channel's commission percent of gross, plus its processing percent of gross, plus the flat fee and processing flat fee once per order. A logged delivery sale can count as more than one order so the flat fees add up.
- **Net revenue** = gross sales − sales tax − channel fees − other expenses.
- **Profit ratio** = revenue ÷ ingredient cost. The headline uses net revenue. The reports page has a **Gross sales** toggle. Cost comes from each item's recipe and the inventory unit cost saved when the order was placed.
- Unit cost = pack price ÷ pack size. Restocking records that price in the cost history.
- Stock is deducted when an order is **completed**, unless Settings says to deduct when someone taps **Start Preparing**. Cancelling puts the stock back.

## Run it on your computer

Install [Node.js](https://nodejs.org) 20 or newer, and Postgres (or a Neon connection string).

```bash
npm install
cp .env.example .env
```

Fill in `.env`, then:

```bash
npx prisma migrate deploy
npm run dev
```

Open `http://localhost:3000`.

## Project map

- `src/components/PublicSite.tsx` — the public site
- `src/components/CrewApp.tsx` — the crew deck
- `src/lib/money.ts` — tax, fees, and the profit ratio
- `prisma/schema.prisma` — the database tables
- `prisma/migrations` — table changes Vercel applies on each build
