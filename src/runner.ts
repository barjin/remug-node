import { spawn, type ChildProcess } from "node:child_process";

export interface RunResult {
	process: ChildProcess;
}

export function runCommandWithInspect(
	command: string,
	args: string[],
	nodeOptionsInspect: string,
	env: NodeJS.ProcessEnv,
): RunResult {
	const existingNodeOptions = env.NODE_OPTIONS ?? "";
	const mergedNodeOptions = existingNodeOptions
		? `${existingNodeOptions} ${nodeOptionsInspect}`
		: nodeOptionsInspect;
	const envWithInspect = { ...env, NODE_OPTIONS: mergedNodeOptions };
	const process = spawn(command, args, {
		stdio: "inherit",
		env: envWithInspect,
	});
	return { process };
}
