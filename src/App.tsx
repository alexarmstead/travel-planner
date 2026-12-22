import { Home } from './components/Home'
import { NoticeStack, UpdateNotice } from './components/Notices'
import { SignIn } from './components/SignIn'
import { isConfigured } from './firebase'
import { useUser } from './hooks/useUser'

export function App() {
  const user = useUser()
  if (!isConfigured) return <main className="page pt-20">Add the Firebase web config in src/firebaseConfig.ts.</main>
  return (
    <>
      {user === null && (
        <>
          <SignIn />
          <NoticeStack>
            <UpdateNotice />
          </NoticeStack>
        </>
      )}
      {user && <Home key={user.uid} email={user.email ?? ''} />}
    </>
  )
}
