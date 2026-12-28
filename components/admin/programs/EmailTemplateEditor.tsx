import React, { useState } from "react";
import { Mail, ChevronDown, ChevronRight, FileCode, Copy, Check } from "lucide-react";
import { ProgramEmailConfig } from "../../../types/program";

interface EmailTemplateEditorProps {
  config: ProgramEmailConfig;
  hasPartnerOffer?: boolean;
  onChange: (config: ProgramEmailConfig) => void;
}

const TEMPLATE_VARIABLES = [
  { key: "{{userName}}", label: "User Name" },
  { key: "{{programName}}", label: "Program Name" },
  { key: "{{primaryName}}", label: "Primary Enrollee" },
  { key: "{{startDate}}", label: "Start Date" },
  { key: "{{amountPaid}}", label: "Amount Paid" },
  { key: "{{siteUrl}}", label: "Site URL" },
  { key: "{{loginPhoneMasked}}", label: "App Login Phone (masked)" },
  { key: "{{programSlug}}", label: "Program Slug" },
  { key: "{{shippingStreet}}", label: "Ship Street" },
  { key: "{{shippingCity}}", label: "Ship City" },
  { key: "{{shippingState}}", label: "Ship State" },
  { key: "{{shippingZip}}", label: "Ship Zip" },
];

const DEFAULT_WELCOME_SUBJECT = "Welcome to {{programName}} - Enrollment Confirmed!";
const DEFAULT_PARTNER_SUBJECT = "Welcome to {{programName}} - You're Enrolled!";

const DEFAULT_WELCOME_HTML = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;">
<tr><td align="center" style="padding:24px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.07);">

  <!-- Hero -->
  <tr><td style="background:linear-gradient(135deg,#15803d 0%,#16a34a 50%,#22c55e 100%);padding:48px 40px;text-align:center;">
    <p style="margin:0 0 8px;color:rgba(255,255,255,0.85);font-size:14px;letter-spacing:1px;text-transform:uppercase;">LIFELINE WELLNESS INSTITUTE</p>
    <h1 style="margin:0 0 8px;color:#ffffff;font-size:28px;font-weight:700;">Welcome to {{programName}}!</h1>
    <p style="margin:0;color:rgba(255,255,255,0.9);font-size:16px;">Your wellness journey begins soon</p>
  </td></tr>

  <!-- Body -->
  <tr><td style="padding:40px;">

    <p style="margin:0 0 16px;color:#374151;font-size:16px;line-height:1.6;">Hi {{userName}},</p>
    <p style="margin:0 0 24px;color:#374151;font-size:16px;line-height:1.6;">Congratulations! You've taken a powerful step toward feeling lighter, clearer, and more energized.</p>

    <!-- Amount Paid -->
    <div style="background:#f9fafb;border-radius:8px;padding:16px;margin:0 0 24px;border:1px solid #e5e7eb;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="color:#6b7280;font-size:14px;">Program</td><td style="text-align:right;color:#111827;font-weight:600;font-size:14px;">{{programName}}</td></tr>
        <tr><td style="color:#6b7280;font-size:14px;padding-top:8px;">Amount Paid</td><td style="text-align:right;color:#16a34a;font-weight:700;font-size:16px;padding-top:8px;">{{amountPaid}}</td></tr>
      </table>
    </div>

    <!-- IF startDate -->
    <div style="background:#f0fdf4;border:2px solid #16a34a;border-radius:12px;padding:24px;margin:24px 0;text-align:center;">
      <p style="margin:0 0 4px;color:#166534;font-size:13px;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Your Program Starts On</p>
      <p style="margin:0;color:#15803d;font-size:22px;font-weight:700;">{{startDate}}</p>
      <p style="margin:8px 0 0;color:#166534;font-size:13px;">Mark your calendar — your transformation awaits!</p>
    </div>
    <!-- ENDIF startDate -->

    <!-- IF shippingStreet -->
    <div style="margin:20px 0;padding:16px;background:#f9fafb;border-radius:8px;border:1px solid #e5e7eb;">
      <p style="margin:0 0 8px;font-weight:600;color:#374151;font-size:14px;">Shipping Address</p>
      <p style="margin:0;color:#6b7280;font-size:14px;">{{shippingStreet}}<br>{{shippingCity}}, {{shippingState}} {{shippingZip}}<br>{{shippingCountry}}</p>
    </div>
    <!-- ENDIF shippingStreet -->

    <!-- App Download CTA -->
    <div style="background:#f0f9ff;border-radius:12px;padding:24px;margin:24px 0;text-align:center;border:1px solid #bae6fd;">
      <h2 style="margin:0 0 8px;color:#0c4a6e;font-size:18px;font-weight:700;">Download the Lifeline App</h2>
      <p style="margin:0 0 20px;color:#0369a1;font-size:14px;line-height:1.5;">This is where your entire journey lives — daily guidance, step-by-step instructions, and direct access to your Care Partner.</p>
      <p style="margin:0 0 20px;color:#0c4a6e;font-size:14px;font-weight:600;">Log in with {{loginPhoneMasked}} — the number you gave us.</p>
      <table role="presentation" cellpadding="0" cellspacing="0" align="center">
        <tr>
          <td style="padding-right:16px;">
            <a href="https://onelink.to/9nwhss" style="background:#0ea5e9;color:#ffffff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:15px;display:inline-block;">Download Now</a>
          </td>
          <td>
            <img src="https://api.qrserver.com/v1/create-qr-code/?data=https%3A%2F%2Fonelink.to%2F9nwhss&size=100x100&margin=4" width="80" height="80" alt="QR Code" style="border-radius:8px;border:1px solid #e0e7ff;" />
          </td>
        </tr>
      </table>
    </div>

    <!-- What Happens Next -->
    <h2 style="margin:32px 0 16px;color:#111827;font-size:18px;font-weight:700;">What Happens Next</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:0 16px 16px 0;vertical-align:top;width:40px;">
          <div style="width:32px;height:32px;border-radius:50%;background:#16a34a;color:#fff;text-align:center;line-height:32px;font-weight:700;font-size:14px;">1</div>
        </td>
        <td style="padding:0 0 16px 0;vertical-align:top;">
          <p style="margin:0;font-weight:600;color:#1a1a1a;font-size:15px;">Download the Lifeline App</p>
          <p style="margin:4px 0 0;color:#6b7280;font-size:14px;">Get set up before your program starts.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:0 16px 16px 0;vertical-align:top;width:40px;">
          <div style="width:32px;height:32px;border-radius:50%;background:#16a34a;color:#fff;text-align:center;line-height:32px;font-weight:700;font-size:14px;">2</div>
        </td>
        <td style="padding:0 0 16px 0;vertical-align:top;">
          <p style="margin:0;font-weight:600;color:#1a1a1a;font-size:15px;">Check Your Email</p>
          <p style="margin:4px 0 0;color:#6b7280;font-size:14px;">We'll send prep instructions 3 days before launch.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:0 16px 16px 0;vertical-align:top;width:40px;">
          <div style="width:32px;height:32px;border-radius:50%;background:#16a34a;color:#fff;text-align:center;line-height:32px;font-weight:700;font-size:14px;">3</div>
        </td>
        <td style="padding:0 0 16px 0;vertical-align:top;">
          <p style="margin:0;font-weight:600;color:#1a1a1a;font-size:15px;">Prepare Your Space</p>
          <p style="margin:4px 0 0;color:#6b7280;font-size:14px;">A calm, dedicated space helps maximize results.</p>
        </td>
      </tr>
    </table>

    <!-- What's Included -->
    <div style="background:#f9fafb;border-radius:12px;padding:20px;margin:24px 0;border:1px solid #e5e7eb;">
      <h3 style="margin:0 0 12px;color:#111827;font-size:16px;font-weight:700;">What's Included</h3>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="padding:4px 8px 4px 0;vertical-align:top;width:24px;color:#16a34a;font-size:16px;">&#10003;</td>
          <td style="padding:4px 0;color:#374151;font-size:14px;">Daily guided protocols via the app</td>
        </tr>
        <tr>
          <td style="padding:4px 8px 4px 0;vertical-align:top;width:24px;color:#16a34a;font-size:16px;">&#10003;</td>
          <td style="padding:4px 0;color:#374151;font-size:14px;">Direct access to your Care Partner</td>
        </tr>
        <tr>
          <td style="padding:4px 8px 4px 0;vertical-align:top;width:24px;color:#16a34a;font-size:16px;">&#10003;</td>
          <td style="padding:4px 0;color:#374151;font-size:14px;">Program materials shipped to your door</td>
        </tr>
        <tr>
          <td style="padding:4px 8px 4px 0;vertical-align:top;width:24px;color:#16a34a;font-size:16px;">&#10003;</td>
          <td style="padding:4px 0;color:#374151;font-size:14px;">Community support group access</td>
        </tr>
      </table>
    </div>

    <!-- Reminder Box -->
    <div style="background:#fef3c7;border-radius:12px;padding:20px;margin:24px 0;border:1px solid #fde68a;">
      <h3 style="margin:0 0 8px;color:#92400e;font-size:16px;font-weight:700;">Don't Forget!</h3>
      <p style="margin:0;color:#92400e;font-size:14px;line-height:1.5;">Download the app now so you're ready when the program starts.</p>
    </div>

    <!-- Help -->
    <div style="text-align:center;margin:24px 0;padding:16px;background:#f9fafb;border-radius:8px;">
      <p style="margin:0 0 4px;color:#6b7280;font-size:13px;">Need help? Call or text us:</p>
      <a href="tel:309-289-2150" style="color:#16a34a;font-size:18px;font-weight:700;text-decoration:none;">309-289-2150</a>
    </div>

    <!-- Closing -->
    <p style="margin:24px 0 0;color:#374151;font-size:16px;line-height:1.6;">We're genuinely excited to walk this journey with you.</p>
    <p style="margin:16px 0 0;color:#374151;font-size:16px;">Warm regards,<br><strong>The Lifeline Wellness Team</strong></p>

  </td></tr>

  <!-- Footer -->
  <tr><td style="background:#f9fafb;padding:24px 40px;text-align:center;border-top:1px solid #e5e7eb;">
    <p style="margin:0 0 8px;color:#9ca3af;font-size:12px;">Lifeline Wellness Institute</p>
    <p style="margin:0;color:#9ca3af;font-size:12px;">
      <a href="{{siteUrl}}/programs/{{programSlug}}" style="color:#16a34a;text-decoration:none;">View Program</a>
      &nbsp;&middot;&nbsp;
      <a href="{{siteUrl}}/account" style="color:#16a34a;text-decoration:none;">My Account</a>
      &nbsp;&middot;&nbsp;
      <a href="mailto:cs@atlifeline.org" style="color:#16a34a;text-decoration:none;">Contact Us</a>
    </p>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>`;

const DEFAULT_PARTNER_HTML = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;">
<tr><td align="center" style="padding:24px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.07);">

  <!-- Hero -->
  <tr><td style="background:linear-gradient(135deg,#15803d 0%,#16a34a 50%,#22c55e 100%);padding:48px 40px;text-align:center;">
    <p style="margin:0 0 8px;color:rgba(255,255,255,0.85);font-size:14px;letter-spacing:1px;text-transform:uppercase;">LIFELINE WELLNESS INSTITUTE</p>
    <h1 style="margin:0 0 8px;color:#ffffff;font-size:28px;font-weight:700;">Welcome to {{programName}}!</h1>
    <p style="margin:0;color:rgba(255,255,255,0.9);font-size:16px;">You're Enrolled!</p>
  </td></tr>

  <!-- Body -->
  <tr><td style="padding:40px;">

    <p style="margin:0 0 16px;color:#374151;font-size:16px;line-height:1.6;">Hi {{userName}},</p>
    <p style="margin:0 0 24px;color:#374151;font-size:16px;line-height:1.6;">Great news! {{primaryName}} has enrolled you in {{programName}} as their +1 partner.</p>

    <!-- What does this mean? -->
    <div style="background:#eff6ff;border-radius:12px;padding:20px;margin:0 0 24px;border:1px solid #bfdbfe;">
      <p style="margin:0 0 12px;font-weight:700;color:#1e40af;font-size:16px;">What does this mean?</p>
      <ul style="margin:0;padding-left:20px;">
        <li style="padding:4px 0;color:#1e3a8a;font-size:14px;">Full access to the program at no additional cost</li>
        <li style="padding:4px 0;color:#1e3a8a;font-size:14px;">All program materials and communications</li>
        <li style="padding:4px 0;color:#1e3a8a;font-size:14px;">Participate alongside {{primaryName}}</li>
      </ul>
    </div>

    <!-- IF startDate -->
    <div style="background:#f0fdf4;border:2px solid #16a34a;border-radius:12px;padding:24px;margin:24px 0;text-align:center;">
      <p style="margin:0 0 4px;color:#166534;font-size:13px;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Your Program Starts On</p>
      <p style="margin:0;color:#15803d;font-size:22px;font-weight:700;">{{startDate}}</p>
      <p style="margin:8px 0 0;color:#166534;font-size:13px;">Mark your calendar — your transformation awaits!</p>
    </div>
    <!-- ENDIF startDate -->

    <!-- IF shippingStreet -->
    <div style="margin:20px 0;padding:16px;background:#f9fafb;border-radius:8px;border:1px solid #e5e7eb;">
      <p style="margin:0 0 8px;font-weight:600;color:#374151;font-size:14px;">Your Shipping Address</p>
      <p style="margin:0;color:#6b7280;font-size:14px;">{{shippingStreet}}<br>{{shippingCity}}, {{shippingState}} {{shippingZip}}<br>{{shippingCountry}}</p>
    </div>
    <!-- ENDIF shippingStreet -->

    <!-- App Download CTA -->
    <div style="background:#f0f9ff;border-radius:12px;padding:24px;margin:24px 0;text-align:center;border:1px solid #bae6fd;">
      <h2 style="margin:0 0 8px;color:#0c4a6e;font-size:18px;font-weight:700;">Download the Lifeline App</h2>
      <p style="margin:0 0 20px;color:#0369a1;font-size:14px;line-height:1.5;">This is where your entire journey lives — daily guidance, step-by-step instructions, and direct access to your Care Partner.</p>
      <p style="margin:0 0 20px;color:#0c4a6e;font-size:14px;font-weight:600;">Log in with {{loginPhoneMasked}} — the number you gave us.</p>
      <table role="presentation" cellpadding="0" cellspacing="0" align="center">
        <tr>
          <td style="padding-right:16px;">
            <a href="https://onelink.to/9nwhss" style="background:#0ea5e9;color:#ffffff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:15px;display:inline-block;">Download Now</a>
          </td>
          <td>
            <img src="https://api.qrserver.com/v1/create-qr-code/?data=https%3A%2F%2Fonelink.to%2F9nwhss&size=100x100&margin=4" width="80" height="80" alt="QR Code" style="border-radius:8px;border:1px solid #e0e7ff;" />
          </td>
        </tr>
      </table>
    </div>

    <!-- What Happens Next -->
    <h2 style="margin:32px 0 16px;color:#111827;font-size:18px;font-weight:700;">What Happens Next</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:0 16px 16px 0;vertical-align:top;width:40px;">
          <div style="width:32px;height:32px;border-radius:50%;background:#16a34a;color:#fff;text-align:center;line-height:32px;font-weight:700;font-size:14px;">1</div>
        </td>
        <td style="padding:0 0 16px 0;vertical-align:top;">
          <p style="margin:0;font-weight:600;color:#1a1a1a;font-size:15px;">Download the Lifeline App</p>
          <p style="margin:4px 0 0;color:#6b7280;font-size:14px;">Get set up before your program starts.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:0 16px 16px 0;vertical-align:top;width:40px;">
          <div style="width:32px;height:32px;border-radius:50%;background:#16a34a;color:#fff;text-align:center;line-height:32px;font-weight:700;font-size:14px;">2</div>
        </td>
        <td style="padding:0 0 16px 0;vertical-align:top;">
          <p style="margin:0;font-weight:600;color:#1a1a1a;font-size:15px;">Connect with {{primaryName}}</p>
          <p style="margin:4px 0 0;color:#6b7280;font-size:14px;">You'll be going through this together!</p>
        </td>
      </tr>
      <tr>
        <td style="padding:0 16px 16px 0;vertical-align:top;width:40px;">
          <div style="width:32px;height:32px;border-radius:50%;background:#16a34a;color:#fff;text-align:center;line-height:32px;font-weight:700;font-size:14px;">3</div>
        </td>
        <td style="padding:0 0 16px 0;vertical-align:top;">
          <p style="margin:0;font-weight:600;color:#1a1a1a;font-size:15px;">Check Your Email</p>
          <p style="margin:4px 0 0;color:#6b7280;font-size:14px;">We'll send prep instructions soon.</p>
        </td>
      </tr>
    </table>

    <!-- What's Included -->
    <div style="background:#f9fafb;border-radius:12px;padding:20px;margin:24px 0;border:1px solid #e5e7eb;">
      <h3 style="margin:0 0 12px;color:#111827;font-size:16px;font-weight:700;">What's Included</h3>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="padding:4px 8px 4px 0;vertical-align:top;width:24px;color:#16a34a;font-size:16px;">&#10003;</td>
          <td style="padding:4px 0;color:#374151;font-size:14px;">Daily guided protocols via the app</td>
        </tr>
        <tr>
          <td style="padding:4px 8px 4px 0;vertical-align:top;width:24px;color:#16a34a;font-size:16px;">&#10003;</td>
          <td style="padding:4px 0;color:#374151;font-size:14px;">Direct access to your Care Partner</td>
        </tr>
        <tr>
          <td style="padding:4px 8px 4px 0;vertical-align:top;width:24px;color:#16a34a;font-size:16px;">&#10003;</td>
          <td style="padding:4px 0;color:#374151;font-size:14px;">Program materials shipped to your door</td>
        </tr>
        <tr>
          <td style="padding:4px 8px 4px 0;vertical-align:top;width:24px;color:#16a34a;font-size:16px;">&#10003;</td>
          <td style="padding:4px 0;color:#374151;font-size:14px;">Community support group access</td>
        </tr>
      </table>
    </div>

    <!-- Reminder Box -->
    <div style="background:#fef3c7;border-radius:12px;padding:20px;margin:24px 0;border:1px solid #fde68a;">
      <h3 style="margin:0 0 8px;color:#92400e;font-size:16px;font-weight:700;">Don't Forget!</h3>
      <p style="margin:0;color:#92400e;font-size:14px;line-height:1.5;">You and {{primaryName}} are in this together!</p>
    </div>

    <!-- Help -->
    <div style="text-align:center;margin:24px 0;padding:16px;background:#f9fafb;border-radius:8px;">
      <p style="margin:0 0 4px;color:#6b7280;font-size:13px;">Need help? Call or text us:</p>
      <a href="tel:309-289-2150" style="color:#16a34a;font-size:18px;font-weight:700;text-decoration:none;">309-289-2150</a>
    </div>

    <!-- Closing -->
    <p style="margin:24px 0 0;color:#374151;font-size:16px;line-height:1.6;">We're genuinely excited to walk this journey with you.</p>
    <p style="margin:16px 0 0;color:#374151;font-size:16px;">Warm regards,<br><strong>The Lifeline Wellness Team</strong></p>

  </td></tr>

  <!-- Footer -->
  <tr><td style="background:#f9fafb;padding:24px 40px;text-align:center;border-top:1px solid #e5e7eb;">
    <p style="margin:0 0 8px;color:#9ca3af;font-size:12px;">Lifeline Wellness Institute</p>
    <p style="margin:0;color:#9ca3af;font-size:12px;">
      <a href="{{siteUrl}}/programs/{{programSlug}}" style="color:#16a34a;text-decoration:none;">View Program</a>
      &nbsp;&middot;&nbsp;
      <a href="{{siteUrl}}/account" style="color:#16a34a;text-decoration:none;">My Account</a>
      &nbsp;&middot;&nbsp;
      <a href="mailto:cs@atlifeline.org" style="color:#16a34a;text-decoration:none;">Contact Us</a>
    </p>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>`;

function HtmlEmailSection({
  label,
  subjectValue,
  subjectPlaceholder,
  htmlValue,
  defaultHtml,
  onSubjectChange,
  onHtmlChange,
}: {
  label: string;
  subjectValue: string;
  subjectPlaceholder: string;
  htmlValue: string;
  defaultHtml: string;
  onSubjectChange: (v: string | undefined) => void;
  onHtmlChange: (v: string | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const inputClass = "w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent";
  const labelClass = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1";

  const handleCopyHtml = async () => {
    const text = htmlValue || defaultHtml;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="border border-gray-200 dark:border-dark-border rounded-lg">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-dark-bgSecondary rounded-lg"
      >
        <span className="text-sm font-medium text-gray-900 dark:text-white">
          {label}
        </span>
        <div className="flex items-center gap-2">
          {htmlValue && (
            <span className="text-xs text-green-600 dark:text-green-400 font-medium">Custom HTML</span>
          )}
          {open ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-gray-200 dark:border-dark-border pt-4">
          <div>
            <label className={labelClass}>Email Subject</label>
            <input
              type="text"
              value={subjectValue ?? ""}
              onChange={(e) => onSubjectChange(e.target.value || undefined)}
              placeholder={subjectPlaceholder}
              className={inputClass}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className={labelClass}>HTML Body</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyHtml}
                  className="text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 flex items-center gap-1"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => onHtmlChange(defaultHtml)}
                  className="text-xs text-brand-primary hover:text-brand-primaryDark flex items-center gap-1"
                >
                  <FileCode className="w-3 h-3" /> Load Default Template
                </button>
              </div>
            </div>
            <textarea
              value={htmlValue ?? ""}
              onChange={(e) => onHtmlChange(e.target.value || undefined)}
              placeholder="Leave empty to use built-in default template..."
              rows={20}
              spellCheck={false}
              className={`${inputClass} resize-y font-mono text-xs leading-relaxed`}
            />
            <p className="mt-1.5 text-xs text-gray-400 dark:text-gray-500">
              Use <code className="px-1 py-0.5 bg-gray-100 dark:bg-dark-bgTertiary rounded">{`{{variableName}}`}</code> for dynamic content.
              Use <code className="px-1 py-0.5 bg-gray-100 dark:bg-dark-bgTertiary rounded">{`<!-- IF varName -->...<!-- ENDIF varName -->`}</code> for conditional sections.
              Leave empty to use the built-in default.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function EmailTemplateEditor({ config, hasPartnerOffer, onChange }: EmailTemplateEditorProps) {
  const update = (updates: Partial<ProgramEmailConfig>) => {
    onChange({ ...config, ...updates });
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <Mail className="w-5 h-5 text-brand-primary" />
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
          Email Templates
        </h4>
      </div>

      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
        Customize the enrollment confirmation emails with full HTML control. Use template variables for dynamic content.
      </p>

      {/* Template Variables Reference */}
      <div className="flex flex-wrap gap-2 mb-6">
        {TEMPLATE_VARIABLES.map((v) => (
          <span
            key={v.key}
            className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-mono
                     bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300
                     border border-blue-200 dark:border-blue-800"
          >
            {v.key}
            <span className="ml-1.5 text-blue-500 dark:text-blue-400 font-sans">{v.label}</span>
          </span>
        ))}
      </div>

      {/* Primary Email Section */}
      <div className="space-y-4">
        <HtmlEmailSection
          label="Primary Enrollment Email"
          subjectValue={config.welcomeSubject ?? ""}
          subjectPlaceholder={DEFAULT_WELCOME_SUBJECT}
          htmlValue={config.welcomeHtml ?? ""}
          defaultHtml={DEFAULT_WELCOME_HTML}
          onSubjectChange={(v) => update({ welcomeSubject: v })}
          onHtmlChange={(v) => update({ welcomeHtml: v })}
        />

        {/* Partner Email Section */}
        {hasPartnerOffer && (
          <HtmlEmailSection
            label="Partner Enrollment Email"
            subjectValue={config.partnerSubject ?? ""}
            subjectPlaceholder={DEFAULT_PARTNER_SUBJECT}
            htmlValue={config.partnerHtml ?? ""}
            defaultHtml={DEFAULT_PARTNER_HTML}
            onSubjectChange={(v) => update({ partnerSubject: v })}
            onHtmlChange={(v) => update({ partnerHtml: v })}
          />
        )}
      </div>
    </div>
  );
}
