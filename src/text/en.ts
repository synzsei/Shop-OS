/** Every word a person can read. A Filipino version is another object of type `Text`. */
export const en = {
  appName: 'Shop OS',
  appDescription: 'Sales, stock and utang for small shops.',
  signUp: {
    title: 'Create your account',
    submit: 'Create account',
    instead: 'Already have an account?',
    insteadLink: 'Sign in',
  },
  signIn: {
    title: 'Sign in to your store',
    submit: 'Sign in',
    instead: 'New to Shop OS?',
    insteadLink: 'Create an account',
  },
  loginForm: {
    email: 'Email',
    password: 'Password',
    passwordHint: 'At least 8 characters.',
    errors: {
      emailTaken: 'That email already has an account. Sign in instead.',
      invalidEmail: 'Enter an email address like name@example.com.',
      noMatch: 'That email and password do not match an account.',
      passwordTooLong: 'Use a password of 128 characters or fewer.',
      passwordTooShort: 'Use a password of at least 8 characters.',
      tooManyTries: 'Too many tries. Wait a minute, then try again.',
      unknown: 'That did not go through. Check your internet and try again.',
    },
  },
  createStore: {
    title: 'What is your store called?',
    label: 'Store name',
    placeholder: 'Your store name',
    submit: 'Create store',
    errors: {
      'name-missing': 'Enter a name for your store.',
      'name-too-long': 'Use a name of 100 characters or fewer.',
    },
  },
  ownerScreen: {
    emptyTitle: 'Nothing to show yet',
    emptyBody: 'Your store is ready. What you sell will show up here.',
  },
  signOut: {
    submit: 'Sign out',
    failed: 'You are still signed in. Check your internet and try again.',
  },
  notFound: {
    title: 'There is nothing at this address',
    back: 'Go to your store',
  },
  failure: {
    title: 'This screen did not load',
    body: 'Check your internet and try again.',
    retry: 'Try again',
  },
}

export type Text = typeof en
