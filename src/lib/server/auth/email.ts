type AuthEmail = {
  title: string;
  description: string;
  buttonLabel: string;
  url: string;
  logoUrl: string;
};

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export function renderAuthEmail({
  title,
  description,
  buttonLabel,
  url,
  logoUrl,
}: AuthEmail) {
  const notice = "요청한 적이 없다면 이 메일을 무시해 주세요.";
  const href = escapeHtml(url);

  const html = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f6f8fa;font-family:Pretendard,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1f2328;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#ffffff;border:1px solid #d1d9e0;border-radius:8px;">
            <tr>
              <td style="padding:32px;">
                <img src="${escapeHtml(logoUrl)}" width="40" height="40" alt="Nahida Dev" style="display:block;border-radius:9px;" />
                <h1 style="margin:20px 0 8px;font-size:22px;line-height:1.3;">${escapeHtml(title)}</h1>
                <p style="margin:0 0 24px;font-size:14px;line-height:1.65;color:#656d76;">${escapeHtml(description)}</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" bgcolor="#1f883d" style="border-radius:7px;">
                      <a href="${href}" style="display:block;padding:12px 16px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(buttonLabel)}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:24px 0 0;padding-top:18px;border-top:1px solid #eaeef2;font-size:12px;line-height:1.6;color:#656d76;">
                  버튼이 동작하지 않으면 <a href="${href}" style="color:#0969da;">이 링크</a>를 눌러 주세요.<br />${notice}
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `${title}\n\n${description}\n\n${buttonLabel}: ${url}\n\n${notice}`;

  return { html, text };
}
