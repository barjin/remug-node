import { pinggy } from "@pinggy/pinggy";

export async function startTunnel(forwarding: string) {
	const tunnel = await pinggy.createTunnel({ forwarding });
	await tunnel.start();
	const urls = await tunnel.urls();
	return { tunnel, urls } as const;
}
