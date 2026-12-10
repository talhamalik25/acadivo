const LOCAL_MONGO_URI =
  /^mongodb:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$)/i;
const MEMORY_SERVER_URI =
  /^mongodb:\/\/127\.0\.0\.1:\d+\//i;

export function isLocalMongoUri(uri: string | undefined): boolean {
  if (!uri) return false;
  if (/[?&]replicaSet=/i.test(uri) && LOCAL_MONGO_URI.test(uri.split("?")[0])) return true;
  return LOCAL_MONGO_URI.test(uri) || MEMORY_SERVER_URI.test(uri);
}

export function assertLocalMongoUri(uri: string | undefined, purpose: string): string {
  if (!isLocalMongoUri(uri)) {
    throw new Error(
      `Refusing to ${purpose}: MONGODB_URI must be a localhost/127.0.0.1 database (use Docker mongo on 27018 or mongodb-memory-server). Remote URIs are blocked.`,
    );
  }
  return uri!;
}
