import { colors, log } from "./logger.js";

export function printBanner(): void {
	console.error(`
${colors.cyan}${colors.bright}╔════════════════════════════════════════════════════════════════╗
║                   remug, the REMote DebUGger                   ║
╚════════════════════════════════════════════════════════════════╝${colors.reset}
`);
}

export function printDebugInfo(urls: string[]): void {
	const tcpUrl = urls.find((url) => url.startsWith("tcp://"));

	if (!tcpUrl) {
		log(
			"Warning: No TCP tunnel URL found. Debug connection may not work.",
			colors.yellow,
		);
		return;
	}

	const match = tcpUrl.match(/tcp:\/\/([^:]+):(\d+)/);
	if (!match) {
		log(`Tunnel URL: ${tcpUrl}`, colors.green);
		return;
	}

	const [, host, port] = match;

	console.error(`
${colors.green}${colors.bright}✓ Remote debugger tunnel established!${colors.reset}

${colors.cyan}${colors.bright}═══════════════════════════════════════════════════════════════${colors.reset}
${colors.bright}  TUNNEL INFO${colors.reset}
${colors.cyan}═══════════════════════════════════════════════════════════════${colors.reset}

  ${colors.dim}TCP URL:${colors.reset} ${colors.bright}${tcpUrl}${colors.reset}

${colors.cyan}${colors.bright}═══════════════════════════════════════════════════════════════${colors.reset}
${colors.bright}  CONNECT FROM YOUR LOCAL MACHINE${colors.reset}
${colors.cyan}═══════════════════════════════════════════════════════════════${colors.reset}

  ${colors.yellow}VS Code${colors.reset}

  Add this to your launch.json:

  ${colors.dim}{
    "version": "0.2.0",
    "configurations": [
        {
            "type": "node",
            "request": "attach",
            "name": "Attach to Remote",
            "address": "${host}",
            "port": ${port},
        }
    ]
  }${colors.reset}

${colors.cyan}═══════════════════════════════════════════════════════════════${colors.reset}

${colors.dim}The Node.js process is paused waiting for debugger to attach...${colors.reset}
${colors.dim}Press Ctrl+C to stop the debugger and exit.${colors.reset}
`);
}
