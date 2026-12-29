import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { api } from '../services/api'
import eelImage from '../assets/sidat-login-river.png'

export type SignedInUser = { username: string }

export function Login({ onLogin, sessionEnded }: { onLogin: (user: SignedInUser) => void; sessionEnded: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  return <main className="sidat-login">
    <div className="sidat-login-visual" aria-hidden="true">
      <img src={eelImage} alt="" width={1536} height={1024} />
    </div>
    <section className="sidat-login-panel" aria-labelledby="sidat-login-title">
      <div className="sidat-login-brand"><img src={`${import.meta.env.BASE_URL}sidat-mark.svg?v=2`} alt="" width={32} height={32} />SidatVision</div>
      <h1 id="sidat-login-title">Masuk ke SidatVision</h1>
      {sessionEnded && <p className="sidat-login-session-ended" role="status">Sesi berakhir. Akun mungkin telah dipakai untuk masuk di perangkat lain. Silakan masuk kembali.</p>}

      <form onSubmit={async (event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        setBusy(true)
        setError('')
        try {
          const response = await fetch(`${api}/auth/login`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: form.get('username'), password: form.get('password') }),
          })
          const data = await response.json()
          if (!response.ok) {
            setError(typeof data.detail === 'string' ? data.detail : 'Periksa nama pengguna dan kata sandi.')
            return
          }
          onLogin(data)
        } catch {
          setError('Backend login tidak dapat dihubungi.')
        } finally {
          setBusy(false)
        }
      }}>
        <label>Nama pengguna<input name="username" autoComplete="username" required maxLength={80} /></label>
        <label>Kata sandi<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
        {error && <p className="sidat-login-error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Memeriksa akun…' : 'Masuk'} <ArrowRight size={16} /></button>
      </form>
    </section>
  </main>
}
