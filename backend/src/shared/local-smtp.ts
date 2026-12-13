// An SMTP relay can run on the same host. Mailgun template variables also
// form the plain-text message when the operator selects SMTP.
import nodemailer = require('nodemailer');

export async function sendLocalMail(message: any) {
  const values = JSON.parse(message['h:X-Mailgun-Variables'] || '{}');
  const details = Object.entries(values).map(([key, value]) => key + ': ' + String(value));
  const transport = nodemailer.createTransport(process.env.SMTP_URL);
  const result = await transport.sendMail({
    from: message.from, to: message.to, subject: message.subject,
    text: message.text || [message.subject, '', ...details].join('\n'),
  });
  return { id: result.messageId, message: 'Queued for delivery' };
}
