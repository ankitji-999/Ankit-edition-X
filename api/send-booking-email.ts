import type { IncomingMessage, ServerResponse } from "node:http";

type VercelRequest = IncomingMessage & {
  method?: string;
  body?: unknown;
};

type VercelResponse = ServerResponse & {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS,POST,PUT");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }

  if (req.method === "POST") {
    try {
      const parsedBody =
        typeof req.body === "string"
          ? JSON.parse(req.body || "{}")
          : (req.body as Record<string, string | undefined> | undefined) || {};

      const {
        senderName,
        senderEmail,
        phoneNumber,
        instagram,
        youtube,
        projectType,
        budget,
        brief,
        deadline,
        referenceLinks,
      } = parsedBody;

      if (typeof senderName !== "string" || !senderName.trim()) {
        return res.status(400).json({ error: "Validation error: Client name is required." });
      }

      if (typeof senderEmail !== "string" || !senderEmail.trim() || !senderEmail.includes("@")) {
        return res.status(400).json({ error: "Validation error: A valid email address is required." });
      }

      if (typeof brief !== "string" || !brief.trim()) {
        return res.status(400).json({ error: "Validation error: Project brief/description is required." });
      }

      const cleanPhone = typeof phoneNumber === "string" ? phoneNumber.trim() : "";
      const cleanInsta = typeof instagram === "string" ? instagram.trim() : "";
      const cleanYoutube = typeof youtube === "string" ? youtube.trim() : "";

      if (!cleanPhone && !cleanInsta) {
        return res.status(400).json({
          error: "Validation error: Please provide at least one contact method (Phone Number or Instagram ID).",
        });
      }

      let detectedLinks = typeof referenceLinks === "string" ? referenceLinks.trim() : "";
      if (!detectedLinks) {
        const urlMatches = brief.match(/https?:\/\/[^\s]+/g);
        if (urlMatches && urlMatches.length > 0) {
          detectedLinks = urlMatches.join(", ");
        }
      }

      const clientService = typeof projectType === "string" && projectType.trim() ? projectType.trim() : "Video Editing Service";
      const primaryTargetEmail = process.env.NOTIFICATION_EMAIL || process.env.ANKIT_EMAIL || "ankitji4169@gmail.com";
      const secondaryTargetEmail = "shashiranjan836394@gmail.com";
      const targetEmails = Array.from(new Set([primaryTargetEmail, secondaryTargetEmail].filter(Boolean)));

      const submissionTimestamp = new Date().toLocaleString("en-US", {
        timeZone: "Asia/Kolkata",
        dateStyle: "full",
        timeStyle: "medium",
      });

      const emailSubject = `📩 New Render Booking: ${senderName.trim()} - ${clientService}`;

      const fullFormattedBody = `
======================================================
🎬 NEW RENDER BOOKING NOTIFICATION
======================================================

• Client Name:        ${senderName.trim()}
• Email Address:      ${senderEmail.trim()}
• Phone / WhatsApp:   ${cleanPhone || "Not provided"}
• Instagram ID:       ${cleanInsta ? (cleanInsta.startsWith("@") ? cleanInsta : "@" + cleanInsta) : "Not provided"}
• YouTube Channel:    ${cleanYoutube || "Not provided"}

• Service / Format:   ${clientService}
• Allocated Budget:   ${budget || "Not specified"}
• Project Deadline:   ${deadline || "Standard Production Turnaround"}
• Reference Links:    ${detectedLinks || "None provided"}

------------------------------------------------------
📝 PROJECT DESCRIPTION & CLIENT BRIEF:
------------------------------------------------------
${brief.trim()}

------------------------------------------------------
📅 Submission Time (IST): ${submissionTimestamp}
⚡ Source: Ankit Portfolio Showcase App (Render Booking)
======================================================
`.trim();

      const formSubmitPayload: Record<string, string> = {
        name: senderName.trim(),
        email: senderEmail.trim(),
        _replyto: senderEmail.trim(),
        _subject: emailSubject,
        _captcha: "false",
        _template: "table",
        "Client Name": senderName.trim(),
        "Email Address": senderEmail.trim(),
        "Phone / WhatsApp": cleanPhone || "Not provided",
        "Instagram Handle": cleanInsta || "Not provided",
        "YouTube Channel": cleanYoutube || "Not provided",
        "Selected Service": clientService,
        "Budget Range": budget || "Not specified",
        "Target Deadline": deadline || "Standard Turnaround",
        "Reference Links": detectedLinks || "None provided",
        "Project Description": brief.trim(),
        "Full Formatted Details": fullFormattedBody,
        message: fullFormattedBody,
      };

      let emailSent = false;

      await Promise.allSettled(
        targetEmails.map(async (email) => {
          try {
            const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(email)}`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify(formSubmitPayload),
            });
            const data = await response.json().catch(() => null);
            if (response.ok && data?.success !== "false") {
              emailSent = true;
            }
          } catch (err) {
            console.error(`Vercel send email error for ${email}:`, err);
          }
        })
      );

      if (!emailSent && process.env.RESEND_API_KEY) {
        try {
          const resendResp = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            },
            body: JSON.stringify({
              from: "Portfolio Booking <onboarding@resend.dev>",
              to: targetEmails,
              reply_to: senderEmail.trim(),
              subject: emailSubject,
              text: fullFormattedBody,
            }),
          });
          if (resendResp.ok) {
            emailSent = true;
          }
        } catch (resendErr) {
          console.error("Vercel Resend dispatch error:", resendErr);
        }
      }

      return res.status(200).json({
        success: true,
        delivered: emailSent,
        message: emailSent
          ? "Complete booking details sent successfully to your email."
          : "Booking details received and registered.",
        data: {
          clientName: senderName.trim(),
          clientEmail: senderEmail.trim(),
          service: clientService,
          subject: emailSubject,
          recipient: targetEmails.join(", "),
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to process booking email";
      console.error("Booking API error:", err);
      return res.status(500).json({ error: message, success: false });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
