import { connectors } from "../src/lib/connectors";
const r = await connectors.proxy("google-mail", "/gmail/v1/users/me/profile", { method: "GET" });
console.log("status:", r.status);
console.log("body:", (await r.text()).slice(0, 400));
