import { describe, it, expect } from "vitest";
import { renderPattern } from "../render";
import { eventsToMini } from "../unparse";

// The MCP server is a thin wrapper over these engine functions; this test locks
// down the exact shapes the tools return.
describe("mcp server engine contract", () => {
	it("strudel_to_midi payload shape", () => {
		const r = renderPattern("c5 e5 g5 c6", { bars: 1, cycles: 1, conv: "strudel" });
		expect(r).toHaveProperty("lengthBeats", 4);
		expect(r.notes[0]).toEqual({ pitch: 60, start: 0, duration: 1, velocity: 100 });
		expect(r.errors).toEqual([]);
	});

	it("midi_to_strudel round-trips", () => {
		const { notes } = renderPattern("c5 e5 g5 c6", { bars: 1, conv: "strudel" });
		const text = eventsToMini(
			notes.map((n) => ({ pitch: n.pitch, start: n.start, duration: n.duration })),
			{ bars: 1, grid: 4, conv: "strudel" },
		);
		expect(text).toBe("c5 e5 g5 c6");
	});
});
