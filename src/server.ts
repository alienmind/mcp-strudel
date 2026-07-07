#!/usr/bin/env -S npx tsx
/**
 * mcp-strudel - an MCP server exposing Strudel mini-notation ↔ MIDI conversion.
 *
 * It shares the exact parser/scheduler/unparser engine used by the m4l-strudel
 * device (src/lib/mini). Give this server to Claude (e.g. in m4l-claude's
 * mcp-config) so you can describe Strudel patterns in natural language and have
 * Claude convert them and - via the separate ableton-mcp server - write the
 * resulting notes into a clip.
 *
 * Tools:
 * strudel_to_midi - pattern → MIDI note events (pitch/start/duration in beats)
 * midi_to_strudel - MIDI note events → mini-notation text
 * strudel_validate - parse-check a pattern, returning any errors
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { renderPattern } from "./lib/mini/render";
import { eventsToMini, type RawNote } from "./lib/mini/unparse";
import { parseMini } from "./lib/mini/parser";
import type { OctaveConvention } from "./lib/mini/notes";

const convention = z
	.enum(["strudel", "scientific"])
	.default("strudel")
	.describe("Octave convention: strudel (c5=60) or scientific (c4=60)");

const server = new McpServer({ name: "mcp-strudel", version: "0.1.0" });

server.registerTool(
	"strudel_to_midi",
	{
		title: "Strudel → MIDI",
		description:
			"Convert a Strudel mini-notation pattern into MIDI note events. " +
			"Supports sequences, [subdivisions], ~ rests, <alternation>, *repeat, " +
			"@elongation, [a,b] chords, {poly}%n, and euclid(p,s,rot). Returns note " +
			"events with pitch and start/duration in beats, plus total length in beats.",
		inputSchema: {
			pattern: z.string().describe('e.g. "c5 [e5 g5]*2 ~ <a5 b5>"'),
			bars: z.number().int().min(1).max(64).default(1).describe("bars per cycle"),
			cycles: z.number().int().min(1).max(64).default(1),
			conv: convention,
			octaveOffset: z.number().int().min(-4).max(4).default(0),
			velocity: z.number().int().min(1).max(127).default(100),
		},
	},
	async ({ pattern, bars, cycles, conv, octaveOffset, velocity }) => {
		const r = renderPattern(pattern, {
			bars,
			cycles,
			conv: conv as OctaveConvention,
			octaveOffset,
			velocity,
		});
		const payload = {
			lengthBeats: r.lengthBeats,
			noteCount: r.notes.length,
			notes: r.notes,
			errors: r.errors,
		};
		return { content: [{ type: "text", text: JSON.stringify(payload, null, 2) }] };
	},
);

server.registerTool(
	"midi_to_strudel",
	{
		title: "MIDI → Strudel",
		description:
			"Convert MIDI note events (pitch + start/duration in beats) into Strudel " +
			"mini-notation text, quantized to a step grid. Simultaneous notes become " +
			"[a,b] chords; gaps become ~ rests; held notes use @ elongation.",
		inputSchema: {
			notes: z
				.array(
					z.object({
						pitch: z.number().int().min(0).max(127),
						start: z.number().describe("beats from start"),
						duration: z.number().describe("beats"),
					}),
				)
				.describe("note events"),
			bars: z.number().int().min(1).max(64).default(1),
			grid: z.number().int().min(1).max(64).default(16).describe("steps per bar"),
			conv: convention,
			octaveOffset: z.number().int().min(-4).max(4).default(0),
		},
	},
	async ({ notes, bars, grid, conv, octaveOffset }) => {
		const raw: RawNote[] = notes.map((n) => ({
			pitch: n.pitch,
			start: n.start,
			duration: n.duration,
		}));
		const text = eventsToMini(raw, {
			bars,
			grid,
			conv: conv as OctaveConvention,
			octaveOffset,
		});
		return { content: [{ type: "text", text }] };
	},
);

server.registerTool(
	"strudel_validate",
	{
		title: "Validate Strudel pattern",
		description: "Parse a Strudel mini-notation pattern and report any syntax errors.",
		inputSchema: { pattern: z.string() },
	},
	async ({ pattern }) => {
		const { errors } = parseMini(pattern);
		const text =
			errors.length === 0
				? "OK - no errors"
				: errors.map((e) => `pos ${e.pos}: ${e.msg}`).join("\n");
		return { content: [{ type: "text", text }] };
	},
);

async function main() {
	const transport = new StdioServerTransport();
	await server.connect(transport);
	// Note: do not write to stdout - it is the JSON-RPC channel. Use stderr.
	console.error("mcp-strudel server ready (stdio)");
}

main().catch((e) => {
	console.error("mcp-strudel fatal:", e);
	process.exit(1);
});
