import { useState } from 'react'
import { authApi, setAuth, setProfile } from '../../lib/api.js'

export default function AccountSetupPage({ query = '' }) {
  const params = new URLSearchParams(query)
  const emailFromLink = params.get('email') || ''
  const institutionId = params.get('institutionId') || ''
  const role = params.get('role') || 'LeadSchoolAdmin'
  const institutionName = params.get('institutionName') || 'your institution'

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState(emailFromLink)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const isValid = firstName.trim() && lastName.trim() && email.trim() && password.length >= 12 && password === confirmPassword

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#E9E9EA] p-4">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (password !== confirmPassword) {
            setError('Passwords do not match.')
            return
          }
          setError('')
          setBusy(true)
          authApi.register({
            email: email.trim(),
            password,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            role,
            institutionId,
          }).then(async (auth) => {
            setAuth(auth)
            try {
              setProfile(await authApi.profile())
            } catch {
              setProfile(null)
            }
            window.location.hash = '/overview'
            window.location.reload()
          }).catch((err) => setError(err.message)).finally(() => setBusy(false))
        }}
        className="w-full max-w-[420px] rounded-xl border border-[#D1D5DC] bg-white p-6 shadow-sm"
      >
        <h1 className="text-lg font-semibold text-[#111827]">Set up your account</h1>
        <p className="mt-1 text-sm leading-5 text-[#6B7280]">
          You were invited as Lead School Admin for {institutionName}.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-[#374151]">
            First name *
            <input className="h-10 rounded-md border border-[#D1D5DC] px-3 text-sm" placeholder="e.g. Aisha" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-[#374151]">
            Last name *
            <input className="h-10 rounded-md border border-[#D1D5DC] px-3 text-sm" placeholder="e.g. Bello" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
          </label>
        </div>

        <label className="mt-4 flex flex-col gap-1.5 text-xs font-medium text-[#374151]">
          Email address *
          <input className="h-10 rounded-md border border-[#D1D5DC] px-3 text-sm" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>

        <label className="mt-4 flex flex-col gap-1.5 text-xs font-medium text-[#374151]">
          Create password
          <input className="h-10 rounded-md border border-[#D1D5DC] px-3 text-sm" type="password" placeholder="********" value={password} onChange={(e) => setPassword(e.target.value)} minLength={12} required />
        </label>

        <label className="mt-4 flex flex-col gap-1.5 text-xs font-medium text-[#374151]">
          Confirm password
          <input className="h-10 rounded-md border border-[#D1D5DC] px-3 text-sm" type="password" placeholder="********" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={12} required />
        </label>

        {error && <p role="alert" className="mt-4 rounded-lg bg-[#FEE4E2] px-3 py-2 text-sm text-[#D92D20]">{error}</p>}

        <button type="submit" disabled={busy || !isValid} className="mt-5 h-10 w-full rounded-md bg-[#4F46E5] text-sm font-semibold text-white disabled:opacity-50">
          {busy ? 'Activating account…' : 'Activate account'}
        </button>
      </form>
    </div>
  )
}
