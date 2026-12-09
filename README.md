# Calc — Simple & Scientific Calculator

A clean, responsive, zero-scroll simple and scientific calculator built with vanilla HTML5, CSS3, and modular JavaScript.

## Features

- **Standard & Scientific Modes** — Smooth toggle between a focused 4×5 standard layout and a full scientific keypad (4×5 side-by-side on desktop, compact zero-scroll 5×4 on narrow/mobile screens).
- **Precision Math Engine** — Custom recursive-descent expression parser (no `eval()`) with operator precedence, implicit multiplication (`2π`, `3(4+5)`, `2sin(30)`), auto-closed parentheses, and IEEE-754 floating-point cleanup.
- **Full Scientific Toolkit** — `DEG` / `RAD` / `GRAD` angle modes, trig & inverse/hyperbolic functions (`2nd` + `hyp`), `ln` / `log` / `log₂`, powers & nth roots (`x²`, `x³`, `xʸ`, `√x`, `∛x`, `ʸ√x`), factorials (with Lanczos Gamma), `mod`, `EE`, `π`, `e`, `Rand`, and `Ans`.
- **Memory & History** — `MC` / `MR` / `M+` / `M−` / `MS` registers and a top-right corner History popover persisted in `localStorage`.
- **Themes & Keyboard Support** — Light/Dark theme toggle, one-click copy, clipboard paste, and full keyboard shortcuts (`?` to view).

## Usage

Open `index.html` directly in any modern browser, or serve the directory with any static HTTP server.
