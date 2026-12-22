import { useState } from 'react'
import { signIn, signInMessage } from '../data/session'

export function SignIn() {
  const [message, setMessage] = useState('')

  // The button stays active: if the Google window gets lost, a second tap starts over.
  const start = () => {
    setMessage('')
    signIn().catch((error) => setMessage(signInMessage(error)))
  }

  return (
    <main className="page flex flex-col justify-center">
      <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="size-16 rounded-2xl" />
      <h1 className="mt-6 font-serif text-4xl">Trips</h1>
      <button className="btn btn-primary mt-8 w-full sm:w-72" onClick={start}>
        Sign in with Google
      </button>
      <p role="alert" className="mt-4 min-h-12 text-danger">
        {message}
      </p>
    </main>
  )
}
