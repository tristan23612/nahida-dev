import { building } from "$app/env";
import { betterAuth } from "better-auth";
import { captcha } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import { env } from "cloudflare:workers";
import { renderAuthEmail } from "./email";

export function getAuth() {
  if (building) throw new Error("Authentication unavailable during build");
  const secret = env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET must be configured");
  return betterAuth({
    appName: "Nahida Dev",
    baseURL: env.BETTER_AUTH_URL || "http://localhost:5173",
    secret,
    database: env.DB,
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "user",
          input: false,
        },
        archiveApproved: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
      },
      deleteUser: { enabled: true },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      sendResetPassword: async ({ user, url }) =>
        sendAuthEmail(user.email, "비밀번호 재설정", {
          description: "아래 버튼을 눌러 새 비밀번호를 설정하세요.",
          buttonLabel: "비밀번호 재설정",
          url,
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) =>
        sendAuthEmail(user.email, "이메일 확인", {
          description: "아래 버튼을 눌러 가입을 완료하세요.",
          buttonLabel: "이메일 확인",
          url,
        }),
    },
    socialProviders: {
      github: {
        clientId: env.GITHUB_CLIENT_ID || "",
        clientSecret: env.GITHUB_CLIENT_SECRET || "",
      },
    },
    plugins: [
      passkey(),
      captcha({
        provider: "cloudflare-turnstile",
        secretKey: env.TURNSTILE_SECRET_KEY || "",
        endpoints: [
          "/sign-up/email",
          "/sign-in/email",
          "/request-password-reset",
          "/sign-in/passkey",
          "/sign-in/social",
          "/change-password",
        ],
      }),
    ],
    advanced: { database: { generateId: "uuid" } },
  });
}
async function sendAuthEmail(
  to: string,
  subject: string,
  content: { description: string; buttonLabel: string; url: string },
) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM)
    throw new Error("Email delivery is not configured");
  const { html, text } = renderAuthEmail({
    ...content,
    title: subject,
    logoUrl: new URL(
      "/brand/logo.png",
      env.BETTER_AUTH_URL || "http://localhost:5173",
    ).href,
  });
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: env.RESEND_FROM, to, subject, html, text }),
  });
  if (!response.ok) throw new Error("Email delivery failed");
}
