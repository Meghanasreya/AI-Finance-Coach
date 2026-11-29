import express from "express";
import next from "next";
import { clerkMiddleware, getAuth } from "@clerk/express";
import { PrismaClient } from "@prisma/client";
import { isMonth, parseEntry, summarize, toPaise } from "./lib/finance.mjs";

const dev = !process.argv.includes("--production");
process.env.NODE_ENV = dev ? "development" : "production";
const project = next({ dev });
await project.prepare();
const db = new PrismaClient();
const server = express();
const api = express.Router();
server.use("/api", express.json({ limit: "8kb" }), clerkMiddleware({ publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY }), api);
api.use((req, res, next) => {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Please sign in." });
  req.owner = userId;
  res.set("Cache-Control", "no-store");
  next();
});
async function load(owner, month) {
  const entries = await db.entry.findMany({
    where: { owner, date: { startsWith: month + "-" } },
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });
  const budget = await db.budget.findUnique({
    where: { owner_month: { owner, month } },
  });
  return { entries, summary: summarize(entries, budget?.paise ?? null) };
}
api.get("/dashboard", async (req, res) => {
  if (!isMonth(req.query.month))
    return res.status(400).json({ error: "Choose a valid month." });
  res.json(await load(req.owner, req.query.month));
});
api.post("/entries", async (req, res) => {
  const data = parseEntry(req.body);
  if (!data)
    return res
      .status(400)
      .json({
        error:
          "Check the date, category and positive amount (up to two decimals).",
      });
  res
    .status(201)
    .json(await db.entry.create({ data: { ...data, owner: req.owner } }));
});
api.put("/entries/:id", async (req, res) => {
  const data = parseEntry(req.body);
  if (!data)
    return res.status(400).json({ error: "Check the transaction details." });
  const { count } = await db.entry.updateMany({
    where: { id: req.params.id, owner: req.owner },
    data,
  });
  res.sendStatus(count ? 204 : 404);
});
api.delete("/entries/:id", async (req, res) => {
  const { count } = await db.entry.deleteMany({
    where: { id: req.params.id, owner: req.owner },
  });
  res.sendStatus(count ? 204 : 404);
});
api.put("/budget", async (req, res) => {
  const month = req.body?.month,
    paise = toPaise(req.body?.amount);
  if (!isMonth(month) || !paise)
    return res
      .status(400)
      .json({ error: "Enter a valid month and positive budget." });
  const owner = req.owner;
  await db.budget.upsert({
    where: { owner_month: { owner, month } },
    create: { owner, month, paise },
    update: { paise },
  });
  res.sendStatus(204);
});
api.post("/coach", async (req, res) => {
  const { month, question } = req.body ?? {};
  if (
    !isMonth(month) ||
    typeof question !== "string" ||
    !question.trim() ||
    question.length > 400
  )
    return res
      .status(400)
      .json({ error: "Enter a question of up to 400 characters." });
  const { summary } = await load(req.owner, month);
  if (!process.env.ANTHROPIC_API_KEY || !process.env.ANTHROPIC_MODEL)
    return res
      .status(503)
      .json({
        error:
          "To enable the AI coach, configure ANTHROPIC_API_KEY and ANTHROPIC_MODEL on the server.",
      });
  const result = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: AbortSignal.timeout(30000),
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL,
      max_tokens: 350,
      system:
        "Explain monthly household spending in clear English. Amounts supplied are in Indian paise, 100 paise per rupee. Use only the supplied totals. Stick to budgeting and avoid investment advice.",
      messages: [
        { role: "user", content: JSON.stringify({ month, summary, question }) },
      ],
    }),
  });
  if (!result.ok)
    return res
      .status(502)
      .json({
        error:
          "The AI service could not answer. Check the configured model and account quota.",
      });
  const answer = (await result.json()).content
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("\n");
  res.json({ answer });
});
api.use((err, req, res, next) =>
  res
    .status(err.status || 500)
    .json({ error: "Request failed. Check the connection and try again." }),
);
server.use((req, res) => project.getRequestHandler()(req, res));
server.listen(Number(process.env.PORT || 3000));
