export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const gmailMissing = ['GMAIL_USER', 'GMAIL_APP_PASSWORD'].filter((k) => !process.env[k]);
  const metaMissing = ['META_INSTAGRAM_ACCESS_TOKEN', 'META_INSTAGRAM_BUSINESS_ACCOUNT_ID'].filter(
    (k) => !process.env[k]
  );

  return res.status(200).json({
    checked_at: new Date().toISOString(),
    integrations: [
      {
        provider: 'whatsapp_click_to_chat',
        name: 'WhatsApp Click-to-Chat',
        connected: true,
        status_label: 'Active (Free)',
        cost_label: 'Free (₹0 forever)',
        missing_vars: [],
      },
      {
        provider: 'gmail_smtp',
        name: 'Free Email (Gmail SMTP)',
        connected: gmailMissing.length === 0,
        status_label: gmailMissing.length === 0 ? 'Connected' : 'Not Connected',
        cost_label: 'Free (₹0 · ~500 emails/day)',
        missing_vars: gmailMissing,
      },
      {
        provider: 'meta_instagram',
        name: 'Meta Instagram Graph API',
        connected: metaMissing.length === 0,
        status_label: metaMissing.length === 0 ? 'Connected' : 'Not Connected',
        cost_label: 'Free (₹0 forever)',
        missing_vars: metaMissing,
      },
    ],
  });
}
