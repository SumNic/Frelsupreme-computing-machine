import nodemailer from 'nodemailer'

export async function POST(req: Request) {
  const { email, emails, subject, text } = await req.json()
  const recipients: string[] = Array.isArray(emails)
    ? emails
    : typeof email === 'string'
    ? [email]
    : []

  if (recipients.length === 0) {
    return Response.json({ success: false, error: 'Email list is empty' }, { status: 400 })
  }

  const port =
  process.env.SMTP_PORT !== undefined ? Number(process.env.SMTP_PORT) : undefined

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  })

  const fromAddress = `"CtrlDesk" <${process.env.SMTP_FROM}>`
  const sendOptions =
    recipients.length > 1
      ? {
          from: fromAddress,
          to: process.env.SMTP_FROM,
          bcc: recipients,
          subject,
          text,
        }
      : {
          from: fromAddress,
          to: recipients[0],
          subject,
          text,
        }

  await transporter.sendMail(sendOptions)

  return Response.json({ success: true })
}
