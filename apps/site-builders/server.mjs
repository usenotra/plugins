// react-router-serve, but the access log leaves out query strings: Wix pages carry a signed ?instance= that
// grants access to the site until it expires.
import compression from "compression";
import express from "express";
import morgan from "morgan";
import { createRequestHandler } from "@react-router/express";

const BUILD_PATH = "./build/server/index.js";
const build = await import(BUILD_PATH);
const port = Number(process.env.PORT) || 3000;

morgan.token("path", (request) => request.originalUrl.split("?")[0]);

const app = express();
app.disable("x-powered-by");
app.use(compression());
app.use("/assets", express.static("build/client/assets", { immutable: true, maxAge: "1y" }));
app.use(express.static("build/client"));
app.use(express.static("public", { maxAge: "1h" }));
app.use(morgan(":method :path :status :res[content-length] - :response-time ms"));
app.all("*", createRequestHandler({ build, mode: process.env.NODE_ENV }));

const server = process.env.HOST ? app.listen(port, process.env.HOST) : app.listen(port);
server.on("listening", () => console.log(`[site-builders] http://localhost:${port}`));
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, () => server.close(console.error));
}
