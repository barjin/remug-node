# remug

**Node.js Remote Debugger** - A drop-in replacement for `node` that enables remote debugging via a [Pinggy](https://pinggy.io) tunnel.

## The Problem

When running Node.js applications inside Docker containers, attaching a local debugger is challenging because:
- The container's network is isolated
- Port 9229 (debugger port) isn't exposed
- Even if exposed, connecting from your local machine to a remote container requires additional setup

## The Solution

`remug` solves this by:
1. Opening a Pinggy TCP tunnel to the debugger port (9229)
2. Running your Node.js process with `--inspect-brk` (pauses at startup waiting for debugger)
3. Printing connection instructions for your local machine
4. Cleaning up when the process exits

## Installation

```bash
# Use directly with npx (no installation needed)
npx remug your-script.js

# Or install globally
npm install -g remug
```

## Usage

### Basic Usage

Replace `node` with `npx remug` in your command:

```bash
# Before
node index.js

# After
npx remug index.js
```

### In Docker

Update your `Dockerfile` or `docker-compose.yml`:

```dockerfile
# Before
CMD ["node", "index.js"]

# After
CMD ["npx", "remug", "index.js"]
```

Or with docker-compose:

```yaml
services:
  app:
    build: .
    command: npx remug index.js
```

### With Arguments

All arguments are passed through to Node.js:

```bash
npx remug --experimental-modules app.mjs
npx remug -e "console.log('hello')"
npx remug --max-old-space-size=4096 server.js
```

## Output Example

When you run `remug`, you'll see output like:

```
╔═══════════════════════════════════════════════════════════════╗
║                   Node.js Remote Debugger                     ║
║                        (remug)                              ║
╚═══════════════════════════════════════════════════════════════╝

[remug] Starting Pinggy tunnel to localhost:9229...
[remug] Tunnel established!

✓ Remote debugger tunnel established!

═══════════════════════════════════════════════════════════════
  TUNNEL INFO
═══════════════════════════════════════════════════════════════

  TCP URL: tcp://xxx.a.pinggy.link:xxxxx

═══════════════════════════════════════════════════════════════
  CONNECT FROM YOUR LOCAL MACHINE
═══════════════════════════════════════════════════════════════

  Option 1: SSH Tunnel (recommended)

  Run this command on your local machine to create an SSH tunnel:

  ssh -L 9229:localhost:xxxxx -p xxxxx xxx.a.pinggy.link

  Then open Chrome DevTools at:
  chrome://inspect

  Option 2: VS Code

  Add this to your launch.json:

  {
    "type": "node",
    "request": "attach",
    "name": "Attach to Remote",
    "address": "xxx.a.pinggy.link",
    "port": xxxxx,
    "localRoot": "${workspaceFolder}",
    "remoteRoot": "/app"
  }

═══════════════════════════════════════════════════════════════

The Node.js process is paused waiting for debugger to attach...
Press Ctrl+C to stop the debugger and exit.
```

## Connecting Your Debugger

### Chrome DevTools

1. Run the SSH tunnel command shown in the output
2. Open Chrome and navigate to `chrome://inspect`
3. Click "Configure..." and add `localhost:9229`
4. Your remote Node.js process should appear - click "inspect"

### VS Code

1. Create or update `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "attach",
      "name": "Attach to Remote Docker",
      "address": "localhost",
      "port": 9229,
      "localRoot": "${workspaceFolder}",
      "remoteRoot": "/app"
    }
  ]
}
```

2. Run the SSH tunnel command from the output
3. Press F5 or click "Run and Debug" → "Attach to Remote Docker"

## How It Works

1. **Tunnel Creation**: Uses [Pinggy](https://pinggy.io) to create a TCP tunnel from a public URL to `localhost:9229`
2. **Node.js Execution**: Spawns your Node.js process with `--inspect-brk=0.0.0.0:9229`
3. **Signal Handling**: Forwards SIGINT/SIGTERM to gracefully shutdown
4. **Cleanup**: Closes the tunnel when the process exits

## Requirements

- Node.js 18+
- Internet connection (for Pinggy tunnel)

## License

MIT
