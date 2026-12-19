import store from "../server";
import { env, ctx } from "./runtime";

export default {
  fetch(request: Request) {
    // The editor may restore the homepage's file name instead of its route URL.
    const url = new URL(request.url);
    if (url.pathname === "/index" || url.pathname === "/index/") {
      url.pathname = "/";
      return Response.redirect(url.toString(), 302);
    }
    return store.fetch(request, env, ctx);
  },
};
