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
          : (req.body as Record<string, unknown> | undefined) || {};

      const fileData = typeof parsedBody.fileData === "string" ? parsedBody.fileData : "";
      if (!fileData) {
        return res.status(400).json({ error: "Missing fileData" });
      }

      // Serverless platforms have ephemeral disks and Firestore limits docs to 1MB.
      // Return small data URLs directly; large uploads fall back to local cache on the client.
      if (fileData.length > 750000) {
        return res.status(200).json({ url: "local-video-cache", cachedLocally: true });
      }

      return res.status(200).json({ url: fileData });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to process upload";
      console.error("Vercel upload error:", err);
      return res.status(500).json({ error: message });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
