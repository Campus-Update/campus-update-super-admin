export default function AccountSetupPage({ query = '' }) {
  const email = new URLSearchParams(query).get('email')

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#E9E9EA] p-4">
      <section className="w-full max-w-[420px] rounded-xl border border-[#D1D5DC] bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-[#111827]">Account setup</h1>
        <p className="mt-2 text-sm leading-5 text-[#6B7280]">
          {email ? `The invitation for ${email} cannot be activated yet.` : 'This invitation link cannot be activated yet.'}
          {' '}Please contact the platform administrator to complete your account setup.
        </p>
      </section>
    </div>
  )
}
