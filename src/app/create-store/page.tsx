import { redirect } from 'next/navigation'
import { currentLogin } from '@/server/app-deps'
import { getText } from '@/text'
import { CreateStoreForm } from './create-store-form'

export default async function CreateStorePage() {
  const login = await currentLogin()
  if (!login) redirect('/sign-in')
  if (login.storeActor) redirect('/')
  const text = getText()
  return <CreateStoreForm text={text.createStore} signOutText={text.signOut} />
}
