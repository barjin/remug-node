import { colors } from "./logger.js";

export function printBanner(): void {
	console.error(`
${colors.cyan}${colors.bright}╔════════════════════════════════════════════════════════════════╗
║                   remug, the REMote DebUGger                   ║
╚════════════════════════════════════════════════════════════════╝${colors.reset}
`);
}
