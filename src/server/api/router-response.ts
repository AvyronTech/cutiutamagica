export function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return Response.json(data, { ...init, headers });
}

export function methodNotAllowed(allow: string): Response {
  return json(
    { error: { code: "METHOD_NOT_ALLOWED", message: "Metoda nu este permisa." } },
    { status: 405, headers: { allow } },
  );
}
