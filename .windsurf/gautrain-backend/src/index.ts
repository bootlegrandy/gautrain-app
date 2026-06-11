import { createApp } from "./app";

const app = createApp();

const port = Number(process.env.PORT ?? 5000);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`[server] listening on port ${port}`);
});

