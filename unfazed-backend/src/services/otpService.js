const crypto = require('crypto')
const sendEmail = require('./emailService')

// Generate a secure six-digit OTP

function generateOTP() {
  return crypto.randomInt(100000, 1000000).toString()
}

// Protect OTP before database storage

function hashOTP(otp) {
  return crypto
    .createHmac('sha256', process.env.OTP_SECRET)
    .update(otp)
    .digest('hex')
}

// Send verification email

async function sendOTPEmail(email, otp) {

  await sendEmail({
    to: email,

    subject: 'Your Unfazed Verification Code',

    text: `Your verification code is ${otp}. It expires in 10 minutes.`,

    html: `
      <div style="
        background:#F8F9F5;
        padding:40px 15px;
        font-family:Arial,sans-serif;
      ">

        <div style="
          max-width:520px;
          margin:auto;
          background:white;
          border-radius:20px;
          overflow:hidden;
        ">

          <div style="
            background:#203D30;
            padding:30px;
            text-align:center;
          ">
            <h1 style="
              color:white;
              font-family:Georgia,serif;
              margin:0;
            ">
              🌿 Unfazed
            </h1>
          </div>

          <div style="padding:35px;text-align:center;">

            <h2 style="color:#203D30;">
              Verify your email
            </h2>

            <p style="color:#555;line-height:1.7;">
              You're one step closer to joining Unfazed.
              Enter the verification code below to continue.
            </p>

            <div style="
              background:#DCEDE4;
              border-radius:15px;
              padding:24px;
              margin:25px 0;
              font-size:34px;
              font-weight:bold;
              letter-spacing:8px;
              color:#203D30;
            ">
              ${otp}
            </div>

            <p style="color:#386658;">
              This code expires in 10 minutes.
            </p>

            <p style="
              color:#777;
              font-size:13px;
              line-height:1.6;
            ">
              Never share this code with anyone.
              If you didn't request this verification,
              you can safely ignore this email.
            </p>

          </div>

          <div style="
            background:#F1F5F0;
            padding:20px;
            text-align:center;
            font-size:12px;
            color:#777;
          ">
            © 2026 Unfazed. All rights reserved.
          </div>

        </div>
      </div>
    `
  })
}

module.exports = {
  generateOTP,
  hashOTP,
  sendOTPEmail
}