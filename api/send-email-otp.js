// api/send-email.js
import { Resend } from 'resend';
import { Webhook } from 'standardwebhooks';

const resend = new Resend(process.env.RESEND_API_KEY);

export default async function handler(req, res) {
  // 1. Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // 2. Vercel parses the body automatically. We need to stringify it back 
    // to get the exact raw payload for signature verification.
    const payload = JSON.stringify(req.body);
    
    // 3. Get the secret and remove the 'v1,whsec_' prefix
    const secret = process.env.SUPABASE_HOOK_SECRET.replace('v1,whsec_', '');
    const wh = new Webhook(secret);
    
    // 4. Verify the request is actually from Supabase
    const { user, email_data } = wh.verify(payload, req.headers);

    // 5. Extract the token (OTP or link token)
    const otp = email_data.token;

    // 6. Send the email via Resend
    // IMPORTANT: The 'from' address must be a verified domain in your Resend account
    await resend.emails.send({
      from: 'onboarding@yourverifieddomain.com', // <-- CHANGE THIS
      to: user.email,
      subject: 'Your Verification Code',
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Verification Code</h2>
          <p>Enter this code to continue:</p>
          <div style="background: #f4f4f5; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">
            <h1 style="font-size: 32px; letter-spacing: 5px; margin: 0;">${otp}</h1>
          </div>
          <p style="color: #666; font-size: 14px;">If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    return res.status(200).json({ success: true });
    
  } catch (err) {
    console.error('Hook error:', err);
    return res.status(401).json({ error: 'Invalid signature or request failed' });
  }
}