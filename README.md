# AI Finance Coach

A personal budgeting app based on Surisetty Meghana Sreya’s internship report for Avaintern Edutech Pvt. Ltd., Visakhapatnam. This repository contains a new implementation prepared from the report.

## What you can do

Sign in, record income and expenses in Indian rupees, review category totals, set a monthly spending limit and ask Claude about the selected month. Only the signed-in user's transactions contribute to the dashboard. An expense above three times the monthly median is flagged when at least five expenses exist.

## Run locally

Use Node.js 22.12 or later, npm, and a PostgreSQL database. Create a Clerk application and enable a sign-in method. For the optional AI coach, obtain an Anthropic API key and choose a model enabled for that account.

1. Extract the ZIP. Open a terminal in the folder containing package.json.
2. Copy .env.example to .env (on Windows PowerShell, run the command below).

       Copy-Item .env.example .env

3. Set DATABASE_URL to your PostgreSQL database connection string. Add your Clerk publishable key and secret key under the names shown in .env.example. Add ANTHROPIC_API_KEY and ANTHROPIC_MODEL to enable coach replies. Keep .env private.
4. Install the dependencies and create tables in a new, empty database dedicated to this app.

       npm install
       npm run db:setup
       npm run dev

5. Open http://localhost:3000 and sign in. Add an income of ₹10,000 and a food expense of ₹250 in the same month. Enter a ₹3,000 budget. The overview should show a ₹9,750 balance and ₹2,750 left to spend.

## Code

- pages/index.jsx contains the dashboard, transaction form, category chart and coach interface.
- server.mjs serves Next.js and the authenticated Express API. The server takes the owner ID from the verified Clerk session.
- prisma/schema.prisma defines PostgreSQL transaction and budget tables.
- lib/finance.mjs validates entries and calculates monthly totals using integer paise.
- tests/finance.test.mjs covers currency, validation, summaries and unusual spending.

Run npm test for the calculation tests. With the environment configured, run npm run build followed by npm start for production. Use a Node host that supports a persistent Express process and configure its environment variables, PostgreSQL connection and Clerk domain before deployment.

## Share on GitHub

Upload the contents of the application folder, including the README and source folders. Keep your local .env file out of the upload. The internship report included beside this folder is a separate document for your own use. A GitHub repository link shares the source code. A running instance also needs the server, database and service configuration above.
