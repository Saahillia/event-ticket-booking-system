export const LOCAL_DATABASE_URL: string;

export const LOCAL_DATABASE_ENV: Readonly<{
  DATABASE_URL: string;
  POSTGRES_USER: string;
  POSTGRES_PASSWORD: string;
  POSTGRES_DB: string;
}>;

export function assertLocalDatabaseUrl(connectionString: string): void;

export interface LocalDatabaseCommandResult {
  status: number | null;
}

export type LocalDatabaseCommandRunner = (
  command: string,
  args: string[],
  options: { env: NodeJS.ProcessEnv },
) => LocalDatabaseCommandResult;

export function prepareLocalDatabase(options?: {
  run?: LocalDatabaseCommandRunner;
  delay?: (milliseconds: number) => Promise<void>;
  attempts?: number;
}): Promise<void>;
