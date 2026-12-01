import { app } from "./app.js";

const porta = Number(process.env["PORT"] ?? 3001);
const host = process.env["HOST"] ?? "127.0.0.1";

app.listen(porta, host, () => console.log(`API ouvindo em http://${host}:${porta}`));
