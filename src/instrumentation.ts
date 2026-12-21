export async function register() {
  // Build the MySQL tables + seed accounts as soon as the server starts
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { getDb } = await import('./lib/db');
    try {
      await getDb();
    } catch (error) {
      // Don't crash the server: the next request retries the connection
      console.error('[db] startup initialisation failed:', error);
    }
  }
}
