---
title: "mcp-strudel"
---

# mcp-strudel

Model Context Protocol implementation for generating and controlling Strudel patterns with AI.

---

## Overview

![mcp-strudel](/mcp-strudel.png)

# mcp-strudel - Strudel <-> MIDI MCP server

An [MCP](https://modelcontextprotocol.io) server that exposes the Strudel
mini-notation engine (shared with the m4l-strudel device) as tools Claude can
call. Combine it with **ableton-mcp** so you can say things like *"lay down a
d(3,8) kick and a c5 [e5 g5]*2 bassline"* and have Claude convert the
patterns and write them into Ableton clips.

## Tools

- strudel_eval: Evaluates a mini-notation string into a discrete sequence of events.
- strudel_query: Retrieves metadata and definition parameters of available mini-notation patterns.

... (Read more on GitHub)
