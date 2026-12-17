// Notifications : in-app (cloche + notification navigateur) et, si SMTP configuré, e-mail.
// Sans SMTP, les e-mails sont écrits dans data/outbox.log pour la démo.
import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import tls from 'node:tls'
import { db, DATA_DIR } from './db.js'

const OUTBOX = path.join(DATA_DIR, 'outbox.log')
const BASE_URL = process.env.BASE_URL || 'http://localhost:5173'

function notify(userId, message, link = null) {
  db.prepare('INSERT INTO notifications(user_id, message, link) VALUES (?, ?, ?)').run(
    userId,
    message,
    link,
  )
  const u = db.prepare('SELECT email, name FROM users WHERE id = ?').get(userId)
  if (u)
    sendMail(
      u.email,
      '🎅 Super Secret Santa',
      `Bonjour ${u.name},\n\n${message}\n\n${link ? BASE_URL + link : BASE_URL}\n\n— Les lutins d'Escape Santa Corp™`,
    )
}
function notifyMany(userIds, message, link) {
  for (const id of userIds) notify(id, message, link)
}

function sendMail(to, subject, text) {
  const line = `[${new Date().toISOString()}] À: ${to} | ${subject}\n${text}\n---\n`
  fs.appendFile(OUTBOX, line, () => {})
  if (process.env.SMTP_HOST)
    smtpSend(to, subject, text).catch((e) => console.error('SMTP:', e.message))
}

// Mini client SMTP (implicit TLS port 465 ou clair) — évite une dépendance de plus.
function smtpSend(to, subject, text) {
  return new Promise((resolve, reject) => {
    const port = Number(process.env.SMTP_PORT || 465)
    const secure = port === 465
    const sock = secure
      ? tls.connect(port, process.env.SMTP_HOST)
      : net.connect(port, process.env.SMTP_HOST)
    const from = process.env.SMTP_FROM || process.env.SMTP_USER
    const auth = Buffer.from(`\0${process.env.SMTP_USER}\0${process.env.SMTP_PASS}`).toString(
      'base64',
    )
    const steps = [
      'EHLO santa',
      process.env.SMTP_USER ? `AUTH PLAIN ${auth}` : null,
      `MAIL FROM:<${from}>`,
      `RCPT TO:<${to}>`,
      'DATA',
      `From: Super Secret Santa <${from}>\r\nTo: ${to}\r\nSubject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${text.replace(/\n\./g, '\n..')}\r\n.`,
      'QUIT',
    ].filter(Boolean)
    let i = 0
    sock.setEncoding('utf8')
    sock.on('data', (d) => {
      if (/^[45]\d\d /m.test(d)) {
        sock.end()
        return reject(new Error(d.trim()))
      }
      if (/^\d{3} /m.test(d)) {
        if (i < steps.length) sock.write(steps[i++] + '\r\n')
        else {
          sock.end()
          resolve()
        }
      }
    })
    sock.on('error', reject)
    sock.setTimeout(15000, () => {
      sock.destroy()
      reject(new Error('timeout'))
    })
  })
}

export { notify, notifyMany, sendMail }
