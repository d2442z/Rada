import "dotenv/config";
import { seedIfEmpty } from "../src/db/seed";
import { pool } from "../src/db";

seedIfEmpty()
  .then(() => pool.end())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
