import {
	createServer,
	type Server,
	type IncomingMessage,
	type ServerResponse,
	request,
} from "node:http";
import { connect, type Socket } from "node:net";
import { DEBUGGER_PORT } from "./constants.js";
import { colors, log } from "./logger.js";

export function createProxyServer(tunnelAddress: string): Server {
	const server = createServer((req: IncomingMessage, res: ServerResponse) => {
		const headers = { ...req.headers, host: `localhost:${DEBUGGER_PORT}` };

		const proxyReq = request(
			{
				hostname: "localhost",
				port: DEBUGGER_PORT,
				path: req.url,
				method: req.method,
				headers,
			},
			(proxyRes: IncomingMessage) => {
				const chunks: Buffer[] = [];
				proxyRes.on("data", (chunk: Buffer) => chunks.push(chunk));
				proxyRes.on("end", () => {
					let body = Buffer.concat(chunks).toString("utf-8");
					body = body.replaceAll(`localhost:${DEBUGGER_PORT}`, tunnelAddress);

					const responseHeaders = { ...proxyRes.headers };
					if (responseHeaders["content-length"]) {
						responseHeaders["content-length"] =
							Buffer.byteLength(body).toString();
					}

					res.writeHead(proxyRes.statusCode ?? 200, responseHeaders);
					res.end(body);
				});
			},
		);

		proxyReq.on("error", (err: Error) => {
			log(`Proxy HTTP error: ${err.message}`, colors.red);
			res.writeHead(502);
			res.end("Bad Gateway");
		});

		req.pipe(proxyReq);
	});

	server.on(
		"upgrade",
		(req: IncomingMessage, clientSocket: Socket, head: Buffer) => {
			const debuggerSocket = connect(DEBUGGER_PORT, "localhost", () => {
				const headers = Object.entries(req.headers)
					.filter(([key]) => key.toLowerCase() !== "host")
					.map(([key, value]) => `${key}: ${value}`)
					.join("\r\n");

				const upgradeRequest = [
					`${req.method} ${req.url} HTTP/1.1`,
					`Host: localhost:${DEBUGGER_PORT}`,
					headers,
					"",
					"",
				].join("\r\n");

				debuggerSocket.write(upgradeRequest);
				if (head.length > 0) debuggerSocket.write(head);
				debuggerSocket.pipe(clientSocket);
				clientSocket.pipe(debuggerSocket);
			});

			debuggerSocket.on("error", (err: Error) => {
				log(`Proxy WebSocket error: ${err.message}`, colors.red);
				clientSocket.destroy();
			});

			clientSocket.on("error", (err: Error) => {
				log(`Client socket error: ${err.message}`, colors.dim);
				debuggerSocket.destroy();
			});

			clientSocket.on("close", () => debuggerSocket.destroy());
			debuggerSocket.on("close", () => clientSocket.destroy());
		},
	);

	return server;
}
