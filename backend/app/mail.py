"""Reset mail and sign-up code mail.

Sends with SMTP when HUSH_SMTP_HOST is set, else Resend, else nothing.
Every path is synchronous; callers run it in a worker thread.
"""

from __future__ import annotations

import json
import os
import smtplib
from email.message import EmailMessage
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

RESEND_URL = "https://api.resend.com/emails"
DEFAULT_FROM = "hush no-reply <onboarding@resend.dev>"
SUBJECT = "Reset your hush password"
CODE_SUBJECT = "Your hush sign-up code"


def sender() -> str:
    return os.getenv("HUSH_MAIL_FROM", DEFAULT_FROM)


def mail_ready() -> bool:
    """True when at least one sender is configured."""
    return bool(os.getenv("HUSH_RESEND_KEY") or os.getenv("HUSH_SMTP_HOST"))


def text_body(link: str, minutes: int = 30) -> str:
    return (
        "Hello,\n\n"
        "Someone asked to reset the password for this hush account.\n\n"
        f"Set a new password here:\n{link}\n\n"
        f"The link works one time and expires in {minutes} minutes.\n\n"
        "If you did not ask for this, you can ignore this mail.\n"
        "Your password stays the same.\n\n"
        "— hush\n"
    )


def html_body(link: str, minutes: int = 30) -> str:
    return f"""<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#0E1113;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0E1113;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#181D20;border:1px solid #2B3438;border-radius:14px;">
            <tr>
              <td style="padding:28px 28px 8px 28px;font-family:'DM Sans',Helvetica,Arial,sans-serif;color:#F2F5F3;">
                <p style="margin:0 0 18px 0;font-size:20px;font-weight:700;letter-spacing:-0.02em;">
                  <span style="display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;border-radius:6px;background:#C6F24E;color:#0E1113;font-weight:800;">h</span>
                  hush
                </p>
                <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;font-weight:700;">Set a new password</h1>
                <p style="margin:0 0 22px 0;font-size:15px;line-height:1.6;color:#A3AEA9;">
                  Someone asked to reset the password for this hush account.
                  Choose a new one with the button below.
                </p>
                <p style="margin:0 0 22px 0;">
                  <a href="{link}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#C6F24E;color:#0E1113;font-family:'DM Sans',Helvetica,Arial,sans-serif;font-size:15px;font-weight:700;text-decoration:none;">
                    Set a new password
                  </a>
                </p>
                <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#A3AEA9;">
                  This link works one time and expires in {minutes} minutes.
                </p>
                <p style="margin:0 0 24px 0;font-size:13px;line-height:1.6;color:#A3AEA9;">
                  If the button does not open, copy this address into your browser:<br>
                  <span style="color:#F2F5F3;word-break:break-all;">{link}</span>
                </p>
                <hr style="border:none;border-top:1px solid #2B3438;margin:0 0 18px 0;">
                <p style="margin:0 0 24px 0;font-size:13px;line-height:1.6;color:#A3AEA9;">
                  If you did not ask for this, you can ignore this mail.
                  Your password stays the same.
                </p>
              </td>
            </tr>
          </table>
          <p style="max-width:520px;margin:18px 0 0 0;font-family:'DM Sans',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#6C7873;text-align:center;">
            hush keeps your name private. This mail is the only place we use your address.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>"""


def code_text(code: str, minutes: int = 10) -> str:
    return (
        "Hello,\n\n"
        f"Your hush sign-up code is {code}\n\n"
        f"Type it on the sign-up page. It works one time and expires in {minutes} minutes.\n\n"
        "After this, you sign in with your username and password only.\n"
        "We never show this address to anyone else.\n\n"
        "If you did not ask for this, you can ignore this mail.\n\n"
        "— hush\n"
    )


def code_html(code: str, minutes: int = 10) -> str:
    return f"""<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#0E1113;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0E1113;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#181D20;border:1px solid #2B3438;border-radius:14px;">
            <tr>
              <td style="padding:28px 28px 8px 28px;font-family:'DM Sans',Helvetica,Arial,sans-serif;color:#F2F5F3;">
                <p style="margin:0 0 18px 0;font-size:20px;font-weight:700;letter-spacing:-0.02em;">
                  <span style="display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;border-radius:6px;background:#C6F24E;color:#0E1113;font-weight:800;">h</span>
                  hush
                </p>
                <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;font-weight:700;">Your sign-up code</h1>
                <p style="margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#A3AEA9;">Type this code on the sign-up page.</p>
                <p style="margin:0 0 22px 0;font-size:34px;font-weight:700;letter-spacing:0.22em;color:#C6F24E;">{code}</p>
                <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#A3AEA9;">
                  It works one time and expires in {minutes} minutes.
                </p>
                <p style="margin:0 0 24px 0;font-size:13px;line-height:1.6;color:#A3AEA9;">
                  After this, you sign in with your username and password only.
                  We never show this address to anyone else.
                </p>
                <hr style="border:none;border-top:1px solid #2B3438;margin:0 0 18px 0;">
                <p style="margin:0 0 24px 0;font-size:13px;line-height:1.6;color:#A3AEA9;">
                  If you did not ask for this, you can ignore this mail.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>"""


def send_with_resend(to: str, subject: str, text: str, html: str, key: str) -> None:
    payload = json.dumps(
        {
            "from": sender(),
            "to": [to],
            "subject": subject,
            "html": html,
            "text": text,
        }
    ).encode()
    request = Request(
        RESEND_URL,
        data=payload,
        method="POST",
        headers={
            "authorization": f"Bearer {key}",
            "content-type": "application/json",
            "user-agent": "hush/1.0",
        },
    )
    try:
        with urlopen(request, timeout=15) as response:
            response.read()
    except HTTPError as error:
        detail = error.read().decode("utf-8", "replace")[:300]
        raise RuntimeError(f"resend {error.code}: {detail}") from error
    except URLError as error:
        raise RuntimeError(f"resend unreachable: {error.reason}") from error


def send_with_smtp(to: str, subject: str, text: str, html: str) -> None:
    host = os.getenv("HUSH_SMTP_HOST")
    if not host:
        return
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = sender()
    msg["To"] = to
    msg.set_content(text)
    msg.add_alternative(html, subtype="html")
    port = int(os.getenv("HUSH_SMTP_PORT", "587"))
    # Port 465 (or HUSH_SMTP_SSL=1) speaks TLS from the first byte.
    # Port 587 (or 25) starts plain and upgrades with STARTTLS.
    if port == 465 or os.getenv("HUSH_SMTP_SSL") == "1":
        smtp = smtplib.SMTP_SSL(host, port, timeout=10)
        use_starttls = False
    else:
        smtp = smtplib.SMTP(host, port, timeout=10)
        use_starttls = True
    with smtp:
        if os.getenv("HUSH_SMTP_USER"):
            if use_starttls:
                smtp.starttls()
            smtp.login(os.getenv("HUSH_SMTP_USER"), os.getenv("HUSH_SMTP_PASS", ""))
        smtp.send_message(msg)


def send_mail(to: str, subject: str, text: str, html: str) -> bool:
    """Send one mail. Returns False when no sender is set.

    SMTP wins when both are set, so a real mail box can replace Resend
    without deleting the Resend key.
    """
    if os.getenv("HUSH_SMTP_HOST"):
        send_with_smtp(to, subject, text, html)
        return True
    key = os.getenv("HUSH_RESEND_KEY")
    if key:
        send_with_resend(to, subject, text, html, key)
        return True
    return False


def send_reset_mail(to: str, link: str) -> bool:
    return send_mail(to, SUBJECT, text_body(link), html_body(link))


def send_code_mail(to: str, code: str) -> bool:
    return send_mail(to, CODE_SUBJECT, code_text(code), code_html(code))
