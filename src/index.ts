#!/usr/bin/env node

import { type ChildProcess } from "node:child_process";
import { type Server } from "node:http";
import { startTunnel } from "./tunnel.js";
import { createProxyServer } from "./proxy.js";
import { printBanner, printDebugInfo } from "./ui.js";
import { colors, log } from "./logger.js";
import { DEBUGGER_PORT, PROXY_PORT } from "./constants.js";
import { runCommandWithInspect } from "./runner.js";

// colors and log are now imported from logger; banner printed via banner module

// proxy server moved to src/proxy.ts

// printDebugInfo moved to ui.ts

async function main(): Promise<void> {
	// Get the arguments passed to this script (everything after "remug")
	const args = process.argv.slice(2);

	if (args.length === 0) {
		console.error(`
${colors.red}Usage: npx remug <script>${colors.reset}

${colors.dim}remug is a batteries-included solution for remote debugging of Node.JS applications.
It opens a Pinggy tunnel to expose the Node.js debugger port (${DEBUGGER_PORT}).
and sets the --inspect-brk flag to pause the application until a debugger is attached.${colors.reset}

${colors.bright}Examples:${colors.reset}
  npx remug node index.js
  npx remug npx tsx app.ts
  npx remug node -e "console.log('hello')"

${colors.bright}In Dockerfile:${colors.reset}
  ${colors.dim}# Before:${colors.reset}
  CMD ["node", "index.js"]

  ${colors.dim}# After:${colors.reset}
  CMD ["npx", "remug", "node index.js"]
`);
		process.exit(1);
	}

	printBanner();

	log("Starting proxy server and Pinggy tunnel...", colors.cyan);

	let tunnel: Awaited<ReturnType<typeof startTunnel>>["tunnel"] | null = null;
	let nodeProcess: ChildProcess | null = null;
	let proxyServer: Server | null = null;

	// Cleanup function
	const cleanup = async (exitCode: number = 0): Promise<void> => {
		log("Cleaning up...", colors.dim);

		if (nodeProcess && !nodeProcess.killed) {
			log("Terminating Node.js process...", colors.dim);
			nodeProcess.kill("SIGTERM");
		}

		if (proxyServer) {
			log("Closing proxy server...", colors.dim);
			proxyServer.close();
		}

		if (tunnel) {
			try {
				log("Closing tunnel...", colors.dim);
				await tunnel.stop();
			} catch {
				// Ignore errors during cleanup
			}
		}

		process.exit(exitCode);
	};

	// Handle signals for graceful shutdown
	process.on("SIGINT", () => {
		log("Received SIGINT, shutting down...", colors.yellow);
		void cleanup(130);
	});

	process.on("SIGTERM", () => {
		log("Received SIGTERM, shutting down...", colors.yellow);
		void cleanup(143);
	});

	try {
		// Start the tunnel and get URLs
		const { tunnel: startedTunnel, urls } = await startTunnel(
			`tcp://localhost:${PROXY_PORT}`,
		);
		tunnel = startedTunnel;

		log("Tunnel established!", colors.green);
		printDebugInfo(urls);

		// Extract tunnel address for response rewriting
		const tcpUrl = urls.find((url) => url.startsWith("tcp://"));
		const tunnelMatch = tcpUrl?.match(/tcp:\/\/([^:]+):(\d+)/);
		const tunnelAddress = tunnelMatch
			? `${tunnelMatch[1]}:${tunnelMatch[2]}`
			: `localhost:${DEBUGGER_PORT}`;

		// Now start the proxy server with the tunnel address for response rewriting
		proxyServer = createProxyServer(tunnelAddress);
		await new Promise<void>((resolve, reject) => {
			proxyServer!.listen(PROXY_PORT, "localhost", () => {
				log(`Proxy server listening on localhost:${PROXY_PORT}`, colors.green);
				resolve();
			});
			proxyServer!.on("error", reject);
		});

		// Prepare to run the provided command without modifying its arguments
		const command = args[0];
		if (!command) {
			throw new Error(
				"No command provided to remug. Expected something like 'node' or 'npx tsx'.",
			);
		}
		const commandArgs = args.slice(1);
		const inspectFlag = "--inspect-brk=0.0.0.0:9229";
		log(`Starting: ${command} ${commandArgs.join(" ")}`, colors.cyan);
		console.error("");
		nodeProcess = runCommandWithInspect(
			command,
			commandArgs,
			inspectFlag,
			process.env,
		).process;

		// Handle node process exit
		nodeProcess?.on("exit", (code, signal) => {
			if (signal) {
				log(`Node.js process terminated by signal: ${signal}`, colors.yellow);
				void cleanup(
					128 + (signal === "SIGTERM" ? 15 : signal === "SIGINT" ? 2 : 1),
				);
			} else {
				const exitCode = code ?? 0;
				if (exitCode === 0) {
					log("Node.js process exited successfully", colors.green);
				} else {
					log(`Node.js process exited with code: ${exitCode}`, colors.red);
				}
				void cleanup(exitCode);
			}
		});

		nodeProcess?.on("error", (err) => {
			log(`Failed to start Node.js process: ${err.message}`, colors.red);
			void cleanup(1);
		});
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		log(`Error: ${message}`, colors.red);
		await cleanup(1);
	}
}

main().catch((error) => {
	console.error("Fatal error:", error);
	process.exit(1);
});
