import { isEmail } from 'class-validator';

export interface InitialAdminCredentials {
  email: string;
  password: string;
}

export function getInitialAdminCredentials(
  env: NodeJS.ProcessEnv = process.env,
): InitialAdminCredentials {
  const email = env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.INITIAL_ADMIN_PASSWORD;

  if (!email || !isEmail(email)) {
    throw new Error('INITIAL_ADMIN_EMAIL must contain a valid email address.');
  }
  if (!password) {
    throw new Error('INITIAL_ADMIN_PASSWORD is required.');
  }

  return { email, password };
}
