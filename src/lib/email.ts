export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export async function sendTransactionalEmail(input: SendEmailInput): Promise<{
  sent: boolean;
  provider: "resend" | "console";
}> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.EMAIL_FROM?.trim() || "ImageHub <noreply@imagehub.local>";

  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "Resend API error");
      if (process.env.NODE_ENV !== "production" && res.status === 403) {
        console.warn(
          `[ImageHub Dev Email] Resend sandbox restriction (${errText}). Falling back to console output:`
        );
        console.info(`[ImageHub Dev Email] To: ${input.to} | Subject: ${input.subject}`);
        console.info(input.text);
        return { sent: false, provider: "console" };
      }
      throw new Error(`Email delivery failed (${res.status}): ${errText}`);
    }

    return { sent: true, provider: "resend" };
  }

  // Safe development fallback: log subject and recipient without leaking tokens in production
  if (process.env.NODE_ENV !== "production") {
    console.info(`[ImageHub Dev Email] To: ${input.to} | Subject: ${input.subject}`);
    console.info(input.text);
  }

  return { sent: false, provider: "console" };
}
