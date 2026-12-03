import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", "secret-santa")
  : path.join(__dirname, "data");
const DRAW_PATH = path.join(DATA_DIR, "assignments.json");

const MEMBERS = [
  "Akhilesh",
  "Dona",
  "Chikku",
  "Dweeshma",
  "Alna",
  "Anila",
  "Sanjith",
  "Sree Rekha",
  "Yedhu",
  "Aiswarya",
];

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));
app.use(express.static(PUBLIC_DIR, { index: "index.html" }));

let writeChain = Promise.resolve();

function withLock(task) {
  const run = writeChain.then(task, task);
  writeChain = run.then(
    () => {},
    () => {}
  );
  return run;
}

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createDerangement(names) {
  for (let attempt = 0; attempt < 2000; attempt += 1) {
    const perm = shuffle(names);
    if (perm.every((name, index) => name !== names[index])) {
      const assignments = {};
      names.forEach((name, index) => {
        assignments[name] = perm[index];
      });
      return assignments;
    }
  }
  throw new Error("Could not draw a valid Secret Santa matching");
}

function assertValidDraw(assignments) {
  const givers = Object.keys(assignments);
  const giftees = Object.values(assignments);
  if (givers.length !== MEMBERS.length) {
    throw new Error("Draw is missing a member");
  }
  for (const name of MEMBERS) {
    if (!Object.prototype.hasOwnProperty.call(assignments, name)) {
      throw new Error(`Draw is missing ${name}`);
    }
    if (assignments[name] === name) {
      throw new Error(`${name} was matched with themselves`);
    }
    if (!MEMBERS.includes(assignments[name])) {
      throw new Error(`Unknown match for ${name}`);
    }
  }
  if (new Set(giftees).size !== MEMBERS.length) {
    throw new Error("Draw repeated a recipient");
  }
}

function readDraw() {
  const raw = fs.readFileSync(DRAW_PATH, "utf8");
  const draw = JSON.parse(raw);
  assertValidDraw(draw.assignments);
  if (!draw.deliveries || typeof draw.deliveries !== "object") {
    draw.deliveries = {};
  }
  return draw;
}

function writeDraw(draw) {
  const tempPath = `${DRAW_PATH}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(draw, null, 2)}\n`, {
    mode: 0o600,
  });
  fs.renameSync(tempPath, DRAW_PATH);
  fs.chmodSync(DRAW_PATH, 0o600);
}

function ensureDraw() {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(DRAW_PATH)) {
    const draw = {
      createdAt: new Date().toISOString(),
      rule: "Nobody is matched with themselves. Do not share this file.",
      assignments: createDerangement(MEMBERS),
      deliveries: {},
    };
    assertValidDraw(draw.assignments);
    writeDraw(draw);
    return;
  }
  const draw = readDraw();
  writeDraw(draw);
}

function canonicalName(input) {
  const needle = String(input || "").trim().toLowerCase();
  return MEMBERS.find((name) => name.toLowerCase() === needle) || null;
}

function normalizeEmail(input) {
  return String(input || "").trim().toLowerCase();
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildEmail(giver, giftee) {
  const safeGiver = escapeHtml(giver);
  const safeGiftee = escapeHtml(giftee);
  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background:#10241b;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#10241b;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#f6f0e4;border-radius:28px;overflow:hidden;">
            <tr>
              <td style="background:#7c1e2c;padding:32px 28px 28px;text-align:center;">
                <div style="font-family:Georgia,'Times New Roman',serif;color:#f4d48a;font-size:12px;letter-spacing:0.28em;">CHRISTMAS DRAW</div>
                <div style="font-family:Georgia,'Times New Roman',serif;color:#fffaf3;font-size:36px;line-height:1.15;margin-top:10px;">Secret Santa</div>
                <div style="font-family:Georgia,'Times New Roman',serif;color:#f8e7c2;font-size:16px;margin-top:8px;">A name, just for you</div>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 32px 8px;font-family:Georgia,'Times New Roman',serif;color:#1c2b23;font-size:20px;">
                Hello ${safeGiver},
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 0;font-family:Georgia,'Times New Roman',serif;color:#3e4d44;font-size:16px;line-height:1.65;">
                The hat has been drawn. Your match is below, and it is not written anywhere else. Please keep it to yourself.
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fffdf8;border:1px solid #ead9b4;border-radius:20px;">
                  <tr>
                    <td style="padding:26px 18px;text-align:center;">
                      <div style="font-family:Georgia,'Times New Roman',serif;color:#8d6b32;font-size:12px;letter-spacing:0.18em;">YOU ARE BUYING A GIFT FOR</div>
                      <div style="font-family:Georgia,'Times New Roman',serif;color:#7c1e2c;font-size:40px;line-height:1.15;margin-top:10px;">${safeGiftee}</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 32px 8px;font-family:Georgia,'Times New Roman',serif;color:#3e4d44;font-size:16px;line-height:1.65;">
                You did not draw your own name. Keep this to yourself.
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px 8px;font-family:Georgia,'Times New Roman',serif;color:#7c1e2c;font-size:13px;letter-spacing:0.16em;">
                GIFT NOTES
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 0;font-family:Georgia,'Times New Roman',serif;color:#1c2b23;font-size:16px;line-height:1.6;">
                • Keep the gift between <strong>₹400 and ₹500</strong>.
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 0;font-family:Georgia,'Times New Roman',serif;color:#1c2b23;font-size:16px;line-height:1.6;">
                • If you cannot give it in the second or third week, make an earlier arrangement.
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 0;font-family:Georgia,'Times New Roman',serif;color:#1c2b23;font-size:16px;line-height:1.6;">
                • The gift will most likely be handed over on the team outing or lunch day, so have it ready. The date will be announced soon.
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px 36px;font-family:Georgia,'Times New Roman',serif;color:#1c2b23;font-size:16px;line-height:1.65;">
                Wrap it, keep the name a secret, and bring it along. Merry Christmas.
              </td>
            </tr>
          </table>
          <div style="font-family:Georgia,'Times New Roman',serif;color:#d5c4a1;font-size:12px;line-height:1.5;max-width:560px;padding:16px 8px 0;">
            This message was sent only to you. If you did not ask for your Secret Santa name, you can ignore it.
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `Hello ${giver},`,
    "",
    "The hat has been drawn. Your Secret Santa match is a secret.",
    "",
    `You are buying a gift for: ${giftee}`,
    "",
    "You did not draw your own name. Please do not tell anyone.",
    "",
    "Gift notes:",
    "- Keep the gift between Rs 400 and Rs 500.",
    "- If you cannot give it in the second or third week, make an earlier arrangement.",
    "- The gift will most likely be handed over on the team outing or lunch day, so have it ready.",
    "- The date will be announced soon.",
    "",
    "Merry Christmas.",
  ].join("\n");

  return { html, text };
}

async function sendMatchEmail(giver, email, giftee) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  if (!apiKey) {
    throw new Error("BREVO_API_KEY is missing");
  }
  if (!senderEmail) {
    throw new Error(
      "Set BREVO_SENDER_EMAIL in .env to an address you have verified in Brevo"
    );
  }

  const { html, text } = buildEmail(giver, giftee);
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: process.env.BREVO_SENDER_NAME || "Secret Santa",
        email: senderEmail,
      },
      to: [{ email, name: giver }],
      subject: "Your Secret Santa match",
      htmlContent: html,
      textContent: text,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload.message || `Brevo returned ${response.status}`;
    throw new Error(detail);
  }
  return payload.messageId || payload.messageIds || null;
}

const hits = new Map();

function friendlyMailError(error) {
  const message = String(error?.message || "Unknown mail error");
  if (
    message === "fetch failed" ||
    /ECONN|ENOTFOUND|ETIMEDOUT|network/i.test(message)
  ) {
    return "Could not reach Brevo. Check the connection, then try again.";
  }
  if (/unrecognised IP address|authorised_ips/i.test(message)) {
    return "Brevo blocked this network. Open Brevo → Security → Authorised IPs, allow this computer, then try again.";
  }
  return message;
}

function tooManyRequests(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((time) => now - time < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 8;
}

app.get("/api/members", (_req, res) => {
  const draw = readDraw();
  res.json({
    members: MEMBERS,
    taken: MEMBERS.filter((name) =>
      Object.prototype.hasOwnProperty.call(draw.deliveries, name)
    ),
  });
});

app.post("/api/claim", async (req, res) => {
  try {
    const ip = req.ip || "local";
    if (tooManyRequests(ip)) {
      res.status(429).json({
        ok: false,
        message: "Too many tries. Wait a minute, then request the email again.",
      });
      return;
    }

    if (req.body && req.body.company) {
      res.json({
        ok: true,
        message: "If that name is in the draw, the email is on its way.",
      });
      return;
    }

    const name = canonicalName(req.body?.name);
    const email = normalizeEmail(req.body?.email);
    if (!name) {
      res.status(400).json({ ok: false, message: "Choose your name from the list." });
      return;
    }
    if (!isEmail(email)) {
      res.status(400).json({ ok: false, message: "Enter a valid email address." });
      return;
    }

    const result = await withLock(async () => {
      const draw = readDraw();
      const giftee = draw.assignments[name];
      const previous = draw.deliveries[name];

      if (previous) {
        return {
          status: 409,
          body: {
            ok: false,
            message: "This name has already been taken.",
          },
        };
      }

      let messageId;
      try {
        messageId = await sendMatchEmail(name, email, giftee);
      } catch (error) {
        return {
          status: 502,
          body: {
            ok: false,
            message: `The email could not be sent. ${friendlyMailError(error)}`,
          },
        };
      }

      draw.deliveries[name] = {
        email,
        sentAt: new Date().toISOString(),
        messageId,
      };
      writeDraw(draw);

      return {
        status: 200,
        body: {
          ok: true,
          message: `Your match is on its way to ${email}. Check your inbox and spam. Nothing is shown on this page.`,
        },
      };
    });

    res.status(result.status).json(result.body);
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: "Something went wrong before the email was sent. Try again.",
    });
    console.error(error);
  }
});

ensureDraw();

export default app;

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`Secret Santa is ready at http://localhost:${port}`);
    console.log("The draw is in data/assignments.json and is not served on the site.");
  });
}
