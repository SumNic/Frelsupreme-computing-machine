import nodemailer from 'nodemailer'
import pLimit from 'p-limit'

export async function POST(req: Request) {
  const { emails, subject, texts } = await req.json()

  if (emails.length === 0) {
    return Response.json({ success: false, error: 'Email list is empty' }, { status: 400 })
  }

  const port = process.env.SMTP_PORT !== undefined ? Number(process.env.SMTP_PORT) : undefined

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

  const limit = pLimit(5) // максимум 5 одновременно

  await Promise.all(
    emails.map((email: string, index: number) =>
      limit(() =>
        transporter.sendMail({
          from: fromAddress,
          to: email,
          subject,
          text: texts[index],
        })
      )
    )
  )

  return Response.json({ success: true })
}
