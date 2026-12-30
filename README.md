# tex-to-image

A Claude Code mod that draws LaTeX display math in the terminal, using the local `tex-to-image` CLI (Rust, built on [RaTeX](https://crates.io/crates/ratex-render)) as its renderer. It mirrors [claude-code-latex](https://github.com/samox73/claude-code-latex) 0.2.0 by Samuel Recker, with the rust powered CLI in place of the bundled MathJax.

- `$$…$$`, `\[…\]` and bare `equation`, `align`, `gather` and `multline` environments are drawn as images. Inline `$…$` is written as Unicode text.
- Every equation gets a number `(X.Y)`: X is your prompt, Y the equation since that prompt. Write "(3.2)" in a prompt and its LaTeX source goes along with it.
- `/btw` answers are drawn too.

## Requirements

- Claude Code 2.1.287 or later, in Ghostty, kitty or Rex. Rex needs [one line of setup](#rex). Other terminals, and tmux, get Unicode text.
- The `tex-to-image` CLI: `cargo install --path ~/Desktop/rust/projects/tex_to_image`.
- `perl` and `ps`, to read the terminal's cell size. Without them a ratio of 2.15 is assumed.

## Install

Turn off any other plugin that draws math (`tex-display`, `latex-math`): they hook the same messages, and only the first one to run gets to draw.

```sh
claude plugin disable latex-math@anthropic-plugin-directory
claude plugin disable tex-display@claude-code-latex
claude plugin marketplace add ~/Desktop/rust/projects/claude_plugins
claude plugin install tex-to-image@local-plugins
```

Then start a new session. To try it without installing: `claude --plugin-dir ~/Desktop/rust/projects/claude_plugins/tex-to-image`.

### Rex

Add this to `~/.zshrc`:

```sh
[[ $TERM_PROGRAM == rex ]] && export CLAUDE_CODE_FORCE_TERMINAL_IMAGES=1
```

Then open a new shell, or run `source ~/.zshrc`, and restart Claude Code. For a single launch, without changing `~/.zshrc`:

```sh
CLAUDE_CODE_FORCE_TERMINAL_IMAGES=1 claude
```

The plugin detects Rex by itself, but Claude Code has its own check for terminals that can show images, and Rex doesn't pass it. This variable overrides that check. Claude Code reads it at launch, before plugins can change it, so neither the plugin nor `env` in `settings.json` can set it. Without it, math in Rex is Unicode text.

## Settings

In `/config`:

| Setting | Default | What it does |
| --- | --- | --- |
| `command` | `tex-to-image` | The CLI's name or path. `~/.cargo/bin/tex-to-image` is tried next. |
| `cellAspect` | `0` | Cell height ÷ width. 0 reads it from the terminal. `/tex-calibrate` sets it by eye, if that is ever wrong. |
| `scale` | `1` | Height of one em in terminal rows. |

## How it differs from the original

- Each equation is one run of `tex-to-image svg --font-size 1000 --padding 0`. `hooks/cli.ts` turns that SVG into the shapes `hooks/raster.ts` fills.
- The cell size is measured, so there is normally nothing to calibrate.
- `\label` is dropped and `multline` is drawn as `gather`, because RaTeX rejects both.
- LaTeX that RaTeX doesn't know (`\qty`, `\mathbbm`, `\SI`, `\eqref`) shows as a `latex` code block.
- One colour: `\color` is ignored, as in the original.

## Develop

```sh
claude plugin test .            # hooks, with a stand-in for the CLI
node scripts/preview.ts         # sample equations through the real CLI
node scripts/preview.ts out.png '\frac{a}{b}' 60
```

## License

MIT, see `LICENSE`. `hooks/raster.ts`, `hooks/png.ts` and most of `hooks/register.tsx` are from claude-code-latex. `hooks/vendor/latex-inline` is from [latex-inline](https://github.com/dazebug/latex-inline), MIT.
