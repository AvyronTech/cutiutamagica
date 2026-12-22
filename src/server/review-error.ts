export const reviewFailure = (message: string, statusCode = 400) =>
  Object.assign(new Error(message), { statusCode });
