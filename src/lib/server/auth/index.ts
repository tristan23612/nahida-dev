import { building } from '$app/env';
import { betterAuth } from 'better-auth';
import { captcha } from 'better-auth/plugins';
import { passkey } from '@better-auth/passkey';
import { env } from 'cloudflare:workers';

export function getAuth() {
  if (building) throw new Error('Authentication unavailable during build');
  const secret = env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET must be configured');
  return betterAuth({
    appName: 'Nahida', baseURL: env.BETTER_AUTH_URL || 'http://localhost:5173', secret,
    database: env.DB,
    user: { additionalFields: {
      role: { type: 'string', required: false, defaultValue: 'user', input: false },
      archiveApproved: { type: 'boolean', required: false, defaultValue: false, input: false }
    }, deleteUser: { enabled: true } },
    databaseHooks: {
      user: { update: { after: async (user: {id:string;email:string;emailVerified:boolean}) => {
        const ownerEmail = env.OWNER_EMAIL?.trim().toLowerCase();
        if (ownerEmail && user.email.toLowerCase() === ownerEmail && user.emailVerified) {
          const admin = await env.DB.prepare("SELECT id FROM user WHERE role='admin' LIMIT 1").first();
          if (!admin) await env.DB.prepare("UPDATE user SET role='admin',updatedAt=?1 WHERE id=?2").bind(Date.now(),user.id).run();
        }
      } } }
    },
    emailAndPassword: { enabled: true, requireEmailVerification: true,
      sendResetPassword: async ({ user, url }) => sendAuthEmail(user.email, '비밀번호 재설정', `재설정 링크: ${url}`) },
    emailVerification: { sendOnSignUp: true, autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => sendAuthEmail(user.email, '이메일 확인', `확인 링크: ${url}`) },
    socialProviders: { github: { clientId: env.GITHUB_CLIENT_ID || '', clientSecret: env.GITHUB_CLIENT_SECRET || '' } },
    plugins: [passkey(), captcha({ provider: 'cloudflare-turnstile', secretKey: env.TURNSTILE_SECRET_KEY || '', endpoints: ['/sign-up/email', '/sign-in/email', '/request-password-reset', '/sign-in/passkey', '/sign-in/social'] })],
    advanced: { database: { generateId: 'uuid' } }
  });
}
async function sendAuthEmail(to: string, subject: string, text: string) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM) throw new Error('Email delivery is not configured');
  const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers: {
    Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json'
  }, body: JSON.stringify({ from: env.RESEND_FROM, to, subject, text }) });
  if (!response.ok) throw new Error('Email delivery failed');
}

