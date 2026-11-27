/** Runs once when the server starts: seeds starter data if the database is empty. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { seedIfEmpty } = await import("@/db/seed");
    await seedIfEmpty();
  } catch (e) {
    console.error("[seed] skipped:", e instanceof Error ? e.message : e);
  }
}
