import express from "express";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
dotenv.config();
const app = express();
const dir = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
app.disable("x-powered-by");
app.use(express.json({ limit: "150kb" }));
app.use(express.static(path.join(dir, "public"), { extensions: ["html"] }));
const requests = new Map();
function limit(req, res, next) {
  const ip = req.ip;
  const now = Date.now();
  let r = requests.get(ip) || [];
  r = r.filter((t) => now - t < 3600000);
  if (r.length >= 12)
    return res
      .status(429)
      .json({ error: "Demasiados pedidos. Tente mais tarde." });
  r.push(now);
  requests.set(ip, r);
  next();
}
app.post("/api/contact", limit, async (req, res) => {
  const { name, email, company, phone, time, message, website } =
    req.body || {};
  if (website) return res.json({ ok: true });
  if (
    [name, email, company, phone, message].some(
      (v) => typeof v !== "string" || !v.trim(),
    ) ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    message.length > 6000
  )
    return res.status(400).json({ error: "Verifique os campos obrigatórios." });
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, SMTP_SECURE } =
    process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS)
    return res
      .status(503)
      .json({
        error: "O envio de email ainda não está configurado no servidor.",
      });
  try {
    const transport = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: SMTP_SECURE === "true",
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    await transport.sendMail({
      from: SMTP_FROM || SMTP_USER,
      to: "leslie.masters@mcgrathworldwide.com",
      replyTo: email,
      subject: "Website McGrath — Contacto de " + name.replace(/[\r\n]/g, " "),
      text: `Name: ${name}\nEmail: ${email}\nCompany: ${company}\nPhone: ${phone}\nBest time to call: ${time || "Any Time"}\n\nMessage:\n${message}`,
    });
    res.json({ ok: true });
  } catch (e) {
    console.error("SMTP error:", e.message);
    res
      .status(502)
      .json({ error: "Não foi possível enviar a mensagem. Tente novamente." });
  }
});
// Express 4 compatible SPA fallback
app.use((req, res) => res.sendFile(path.join(dir, "public", "index.html")));
app.listen(PORT, "0.0.0.0", () =>
  console.log(`McGrath Worldwide disponível em http://localhost:${PORT}`),
);
