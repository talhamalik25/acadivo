// Demo/archive scripts must never run against production.
if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run an archived demo script with NODE_ENV=production.");
  process.exit(1);
}
