import store from "../server";
import { env, ctx } from "./runtime";

export default {
  fetch(request: Request) {
    return store.fetch(request, env, ctx);
  },
};
