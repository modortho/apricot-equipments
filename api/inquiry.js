/**
 * Vercel Serverless Function: POST /api/inquiry
 * Sends an internal notification to inquiry@apricotequipments.com (with Reply-To set to the customer)
 * and a branded confirmation email to the customer from noreply@apricotequipments.com via Resend.
 */

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const DEFAULT_FROM = 'Apricot Equipments <noreply@apricotequipments.com>';
const DEFAULT_TO = 'inquiry@apricotequipments.com';

function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function sendEmail(apiKey, payload) {
    const response = await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Resend API error (${response.status}): ${errText}`);
    }
    return response.json();
}

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ error: 'Email service is not configured (missing RESEND_API_KEY).' });
    }

    let body = req.body;
    if (typeof body === 'string') {
        try {
            body = JSON.parse(body);
        } catch {
            return res.status(400).json({ error: 'Invalid JSON payload' });
        }
    }

    const name = (body?.name || '').trim();
    const clinic = (body?.clinic || '').trim();
    const email = (body?.email || '').trim();
    const phone = (body?.phone || '').trim();
    const product = (body?.product || 'General Inquiry').trim();
    const message = (body?.message || '').trim();

    if (!name || !email || !phone || !message) {
        return res.status(400).json({ error: 'Please fill in all required fields.' });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const fromAddress = process.env.FROM_EMAIL || DEFAULT_FROM;
    const toAddress = process.env.TO_EMAIL || DEFAULT_TO;

    const safeName = escapeHtml(name);
    const safeClinic = escapeHtml(clinic || 'Not provided');
    const safeEmail = escapeHtml(email);
    const safePhone = escapeHtml(phone);
    const safeProduct = escapeHtml(product);
    const safeMessage = escapeHtml(message).replace(/\n/g, '<br>');

    const internalHtml = `
        <div style="font-family: Arial, sans-serif; color: #1E293B; max-width: 600px; margin: 0 auto;">
            <div style="background: #6BB032; color: #ffffff; padding: 18px 24px; border-radius: 12px 12px 0 0;">
                <h2 style="margin: 0; font-size: 18px;">New Website Inquiry: ${safeProduct}</h2>
            </div>
            <div style="border: 1px solid #e5e7eb; border-top: none; padding: 20px 24px; border-radius: 0 0 12px 12px;">
                <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                    <tr>
                        <td style="padding: 8px 12px; font-weight: bold; color: #475569; width: 140px; border-bottom: 1px solid #f1f5f9;">Name</td>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9;">${safeName}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 12px; font-weight: bold; color: #475569; border-bottom: 1px solid #f1f5f9;">Clinic / Hospital</td>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9;">${safeClinic}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 12px; font-weight: bold; color: #475569; border-bottom: 1px solid #f1f5f9;">Email</td>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9;"><a href="mailto:${safeEmail}">${safeEmail}</a></td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 12px; font-weight: bold; color: #475569; border-bottom: 1px solid #f1f5f9;">Phone</td>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9;">${safePhone}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 12px; font-weight: bold; color: #475569; border-bottom: 1px solid #f1f5f9;">Product</td>
                        <td style="padding: 8px 12px; border-bottom: 1px solid #f1f5f9;">${safeProduct}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 12px; font-weight: bold; color: #475569; vertical-align: top;">Message</td>
                        <td style="padding: 8px 12px;">${safeMessage}</td>
                    </tr>
                </table>
                <p style="margin: 16px 0 0; font-size: 12px; color: #64748b;">
                    Tip: Click <strong>Reply</strong> to respond directly to ${safeName} (${safeEmail}).
                </p>
            </div>
        </div>
    `;

    const customerHtml = `
        <div style="font-family: Arial, sans-serif; color: #1E293B; max-width: 600px; margin: 0 auto;">
            <div style="background: #F8FAF5; border: 1px solid #e5e7eb; border-bottom: 3px solid #6BB032; padding: 20px 24px; border-radius: 12px 12px 0 0;">
                <h2 style="margin: 0; color: #1E8A2E; font-size: 20px;">Thank You for Contacting Apricot Equipments</h2>
            </div>
            <div style="border: 1px solid #e5e7eb; border-top: none; padding: 24px; border-radius: 0 0 12px 12px; font-size: 14px; line-height: 1.6;">
                <p style="margin-top: 0;">Dear ${safeName},</p>
                <p>Thank you for reaching out to <strong>Apricot Equipments</strong>. We have received your inquiry and our team will get back to you within <strong>1 business day</strong> with specifications, pricing, and delivery details.</p>

                <div style="background: #FFF8F2; border: 1px solid #fed7aa; border-radius: 10px; padding: 14px 18px; margin: 18px 0;">
                    <p style="margin: 0 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #D96B00; font-weight: bold;">Your Inquiry Summary</p>
                    <p style="margin: 4px 0;"><strong>Product of Interest:</strong> ${safeProduct}</p>
                    <p style="margin: 4px 0;"><strong>Message:</strong><br>${safeMessage}</p>
                </div>

                <p style="margin-bottom: 4px;">Need immediate assistance? Reach us directly:</p>
                <p style="margin: 0; color: #475569;">
                    Email: <a href="mailto:inquiry@apricotequipments.com" style="color: #1E8A2E;">inquiry@apricotequipments.com</a><br>
                    Phone: <a href="tel:+919888028199" style="color: #1E8A2E;">+91 98880 28199</a>
                </p>
                <p style="margin-top: 20px; margin-bottom: 0; color: #64748b; font-size: 12px;">
                    Warm regards,<br>
                    <strong>Apricot Equipments Team</strong><br>
                    Ludhiana, Punjab, India
                </p>
            </div>
        </div>
    `;

    try {
        await Promise.all([
            sendEmail(apiKey, {
                from: fromAddress,
                to: [toAddress],
                reply_to: email,
                subject: `New Website Inquiry: ${product}`,
                html: internalHtml,
            }),
            sendEmail(apiKey, {
                from: fromAddress,
                to: [email],
                reply_to: toAddress,
                subject: 'Thank you for your inquiry – Apricot Equipments',
                html: customerHtml,
            }),
        ]);

        return res.status(200).json({ ok: true });
    } catch (error) {
        console.error('Inquiry email send failed:', error);
        return res.status(500).json({ error: 'Failed to send inquiry email.' });
    }
}
