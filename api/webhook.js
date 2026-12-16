const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

  try {
    // Sesuaikan key payload email dari webhook Lynk.id
    const payload = req.body;
    const customerEmail = payload?.data?.message_data?.customer?.email || payload?.email;

    if (!customerEmail) return res.status(400).json({ error: 'Email tidak ditemukan' });

    // 1. Buat akun di Firebase Auth dengan password default acak
    const randomPassword = Math.random().toString(36).slice(-10) + 'A1!';
    await admin.auth().createUser({
      email: customerEmail,
      password: randomPassword,
      emailVerified: true
    }).catch((err) => {
      if (err.code !== 'auth/email-already-exists') throw err;
    });

    // 2. Kirim email buat/reset password ke pembeli via Firebase REST API
    const apiKey = process.env.FIREBASE_WEB_API_KEY;
    await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestType: 'PASSWORD_RESET',
        email: customerEmail
      })
    });

    return res.status(200).json({ success: true, email: customerEmail });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
