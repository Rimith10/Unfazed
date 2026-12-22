const nodemailer = require('nodemailer')

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
})

async function sendEmail({ to, subject, html, text }) {
  if (process.env.BREVO_API_KEY) {
    if (!process.env.BREVO_SENDER_EMAIL) throw Error('Email sender not configured')
    const result = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': process.env.BREVO_API_KEY,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'Unfazed', email: process.env.BREVO_SENDER_EMAIL },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: AbortSignal.timeout(12000),
    })
    if (!result.ok) throw Error('Email delivery failed')
    return { accepted: [to] }
  }


  const mailOptions = {
    from: `"Unfazed" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
    text
  }

  const info = await transporter.sendMail(mailOptions)

  return info
}

module.exports = sendEmail