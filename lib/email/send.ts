import { Resend } from "resend";

// Lazily instantiated so missing key only throws at runtime, not build time
function getResend() {
  return new Resend(process.env.RESEND_API_KEY!);
}

interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail({ to, subject, html }: EmailPayload) {
  const { error } = await getResend().emails.send({
    from: `Prode 2026 <${process.env.EMAIL_FROM ?? "noreply@yourapp.com"}>`,
    to,
    subject,
    html,
  });
  if (error) console.error("Email send error:", error);
}

export function matchdaySummaryHtml(opts: {
  displayName: string;
  pointsToday: number;
  rank: number;
  totalUsers: number;
  prizeAmount: number | null;
  appUrl: string;
}): string {
  const rankChange = "";
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; background: #0F0F13; color: #fff; padding: 32px; border-radius: 16px;">
      <h1 style="font-size: 24px; margin: 0 0 8px;">Matchday wrap-up</h1>
      <p style="color: #8B8B9A; margin: 0 0 32px;">Hey ${opts.displayName} 👋</p>

      <div style="background: #1C1C24; border-radius: 12px; padding: 20px; margin-bottom: 16px; text-align: center;">
        <p style="color: #8B8B9A; font-size: 12px; margin: 0 0 4px; text-transform: uppercase; letter-spacing: 0.1em;">Points today</p>
        <p style="font-size: 48px; font-weight: 700; margin: 0; color: #C9F135;">+${opts.pointsToday}</p>
      </div>

      <div style="background: #1C1C24; border-radius: 12px; padding: 20px; margin-bottom: 24px; display: flex; justify-content: space-between;">
        <div>
          <p style="color: #8B8B9A; font-size: 12px; margin: 0 0 4px;">Your rank</p>
          <p style="font-size: 32px; font-weight: 700; margin: 0;">#${opts.rank} <span style="color: #8B8B9A; font-size: 14px;">of ${opts.totalUsers}</span></p>
        </div>
        ${opts.prizeAmount ? `
        <div style="text-align: right;">
          <p style="color: #8B8B9A; font-size: 12px; margin: 0 0 4px;">Your prize</p>
          <p style="font-size: 24px; font-weight: 700; margin: 0; color: #F5B800;">$${opts.prizeAmount.toLocaleString()}</p>
        </div>` : ""}
      </div>

      <a href="${opts.appUrl}/leaderboard"
         style="display: block; background: #C9F135; color: #0F0F13; text-align: center; padding: 16px; border-radius: 12px; font-weight: 600; text-decoration: none;">
        See full leaderboard →
      </a>
    </div>
  `;
}

export function predictionReminderHtml(opts: {
  displayName: string;
  deadline: string;
  appUrl: string;
}): string {
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; background: #0F0F13; color: #fff; padding: 32px; border-radius: 16px;">
      <h1 style="font-size: 24px; margin: 0 0 8px;">Predictions closing soon</h1>
      <p style="color: #8B8B9A; margin: 0 0 24px;">Hey ${opts.displayName} — submit your predictions before ${opts.deadline}.</p>
      <a href="${opts.appUrl}/predictions"
         style="display: block; background: #C9F135; color: #0F0F13; text-align: center; padding: 16px; border-radius: 12px; font-weight: 600; text-decoration: none;">
        Submit predictions →
      </a>
    </div>
  `;
}
