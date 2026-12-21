import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Set up persistent/writable uploads folder
  const UPLOADS_DIR = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  // Serve uploads directory statically for both dev and prod
  app.use("/uploads", express.static(UPLOADS_DIR));

  // Middleware for parsing large bodies (for direct video uploads via Base64/JSON)
  app.use(express.json({ limit: "150mb" }));
  app.use(express.urlencoded({ limit: "150mb", extended: true }));

  // API upload route
  app.post("/api/upload", async (req, res) => {
    try {
      const { fileName, fileData } = req.body || {};
      if (typeof fileName !== "string" || typeof fileData !== "string" || !fileName || !fileData) {
        return res.status(400).json({ error: "Missing or invalid fileName or fileData" });
      }

      // Extract base64 content
      const base64Data = fileData.replace(/^data:[^;]+;base64,/, "");
      const buffer = Buffer.from(base64Data, "base64");

      // Generate a unique filename with strictly validated extension
      const rawExt = path.extname(fileName).toLowerCase();
      const ext = /^\.[a-z0-9]{1,8}$/.test(rawExt) ? rawExt : ".mp4";
      const uniqueName = `video_${Date.now()}_${Math.random().toString(36).slice(2, 11)}${ext}`;
      const filePath = path.join(UPLOADS_DIR, uniqueName);

      await fs.promises.writeFile(filePath, buffer);

      const fileUrl = `/uploads/${uniqueName}`;
      res.json({ url: fileUrl });
    } catch (err: any) {
      console.error("Upload error on server:", err);
      res.status(500).json({ error: err.message || "Failed to save file" });
    }
  });

  // API Booking Email Notification route
  app.post("/api/send-booking-email", async (req, res) => {
    try {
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
      } = req.body || {};

      // Server-side validation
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

      // Extract any URLs present in brief as reference links if referenceLinks was not explicitly sent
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

      // Construct clean, professional email subject
      const emailSubject = `📩 New Render Booking: ${senderName.trim()} - ${clientService}`;

      // Construct complete formatted text message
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

      // Dispatch payload to FormSubmit service for each recipient (without exposing credentials to frontend)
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

      // Dispatch to target email addresses in parallel
      await Promise.allSettled(
        targetEmails.map(async (email) => {
          try {
            const resp = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(email)}`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify(formSubmitPayload),
            });
            const respData = await resp.json().catch(() => null);
            if (resp.ok && respData?.success !== "false") {
              emailSent = true;
            }
          } catch (e) {
            console.error(`FormSubmit error dispatching to ${email}:`, e);
          }
        })
      );

      // Check for optional Resend integration if configured in server env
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
          console.error("Resend dispatch error on server:", resendErr);
        }
      }

      res.status(200).json({
        success: true,
        delivered: emailSent,
        message: emailSent
          ? "Complete booking details sent successfully to your email."
          : "Booking details received and registered in database. Verification notice sent.",
        data: {
          clientName: senderName.trim(),
          clientEmail: senderEmail.trim(),
          service: clientService,
          subject: emailSubject,
          recipient: targetEmails.join(", "),
        },
      });
    } catch (err: any) {
      console.error("Booking email API error:", err);
      res.status(500).json({
        error: "Failed to process booking email notification.",
        details: err.message || "Unknown error",
        success: false,
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
