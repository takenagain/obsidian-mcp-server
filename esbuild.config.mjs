import esbuild from "esbuild";
import { builtinModules } from "node:module";
import { readdirSync, rmSync } from "node:fs";
import process from "node:process";

const mode = process.argv[2] ?? "production";

const common = {
	bundle: true,
	format: "cjs",
	platform: "node",
	target: "es2020",
	legalComments: "none",
	logLevel: "info",
	define: { "process.env.NODE_ENV": '"production"' },
};

if (mode === "test") {
	// Tests bundle only obsidian-free modules. 'obsidian' is not marked external
	// and has no runtime entry point, so a test that imports it fails to build.
	rmSync(".test-build", { recursive: true, force: true });
	const entryPoints = readdirSync("tests")
		.filter((name) => name.endsWith(".test.ts"))
		.map((name) => `tests/${name}`);
	await esbuild.build({
		...common,
		entryPoints,
		outdir: ".test-build",
		outExtension: { ".js": ".cjs" },
		sourcemap: "inline",
		external: [...builtinModules, ...builtinModules.map((m) => `node:${m}`)],
	});
} else if (mode === "production") {
	await esbuild.build({
		...common,
		entryPoints: ["src/main.ts"],
		outfile: "main.js",
		sourcemap: false,
		treeShaking: true,
		external: [
			"obsidian",
			"electron",
			...builtinModules,
			...builtinModules.map((m) => `node:${m}`),
		],
	});
} else {
	console.error(`Unknown mode: ${mode}`);
	process.exit(1);
}
