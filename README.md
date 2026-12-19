# IIEST Shibpur MCP

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js 18+](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org)
[![MCP server](https://img.shields.io/badge/MCP-server-purple.svg)](https://modelcontextprotocol.io)
[![No API key needed](https://img.shields.io/badge/API%20key-not%20needed-success.svg)](#quick-start-about-2-minutes)

**Ask Claude (or any AI assistant that supports MCP) about IIEST Shibpur and get answers straight from [iiests.ac.in](https://www.iiests.ac.in):** notices, tenders, jobs, admissions, fees, departments, faculty, events and more.

> "Any new tenders from IIEST this week?"
>
> "Who teaches in the Computer Science department?"
>
> "What's the B.Tech fee structure?"

Answers come from the live website, with links to the original pages and PDFs. No API key, no account, free.

---

## Quick start (about 2 minutes)

### 1. Install Node.js

You need Node.js 18 or newer. Check by running this in a terminal:

```bash
node --version
```

If you see `v18` or higher, skip ahead. Otherwise download the **LTS** version from [nodejs.org](https://nodejs.org) and install it.

### 2. Add it to your app

Pick the app you use.

<details open>
<summary><b>Claude Code</b></summary>

Run this once in a terminal:

```bash
claude mcp add --scope user iiests -- npx -y github:cneuralnetwork/iiests-mcp
```

`--scope user` makes it available in all your projects. Start a new Claude Code session afterwards.

</details>

<details>
<summary><b>Claude Desktop</b></summary>

1. Open Claude Desktop, go to **Settings → Developer → Edit Config**. This opens `claude_desktop_config.json`.
2. Paste this in (if the file already has an `"mcpServers"` section, add just the `"iiests"` part inside it):

   ```json
   {
     "mcpServers": {
       "iiests": {
         "command": "npx",
         "args": ["-y", "github:cneuralnetwork/iiests-mcp"]
       }
     }
   }
   ```

3. Save the file and **fully quit and reopen** Claude Desktop.

</details>

<details>
<summary><b>Cursor</b></summary>

Open **Cursor Settings → MCP → Add new MCP server**, or edit `~/.cursor/mcp.json`, and add:

```json
{
  "mcpServers": {
    "iiests": {
      "command": "npx",
      "args": ["-y", "github:cneuralnetwork/iiests-mcp"]
    }
  }
}
```

</details>

<details>
<summary><b>Any other MCP app</b></summary>

Add a **stdio** server with:

- **Command:** `npx`
- **Arguments:** `-y github:cneuralnetwork/iiests-mcp`

</details>

### 3. Try it

Ask your assistant:

```
List all departments at IIEST Shibpur.
```

If you get the list back, you're done. The first start takes a few seconds (up to 30 on a slow connection) while it downloads; after that it starts quickly.

---

## Things you can ask

**Notices and tenders**
- What are the latest tenders from IIEST?
- Show me IIEST job openings posted this year.
- Any new admission notices from IIEST?
- List the latest student notices with their PDF links.

**Admissions, fees and campus**
- What's the fee structure for B.Tech at IIEST?
- How do UG admissions work at IIEST? Summarise the JoSAA process.
- Tell me about the hostels at IIEST.
- How do I get to the IIEST campus from Howrah station?

**Departments and faculty**
- List all departments and schools at IIEST.
- Who are the faculty in Computer Science and Technology?
- What research areas does the Civil Engineering department work on?
- Find CST professors who work on machine learning and give me their emails.

**News, events and research**
- What events are coming up at IIEST?
- What have IIEST students achieved recently?
- Show IIEST's latest placement statistics.
- List IIEST's recent patents.

You can also ask for answers in Hindi or Bengali, but many pages only exist in English on the IIEST site.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `npx: command not found` | Node.js isn't installed or the terminal was opened before installing it. Install Node.js (step 1), then open a new terminal or restart the app. |
| The assistant doesn't seem to know about IIEST | Restart the app fully (Claude Desktop) or start a new session (Claude Code). In Claude Code, type `/mcp` to check that `iiests` shows as connected. |
| First answer is slow | Normal on first start: it downloads the server. Later starts are fast. |
| Keyword searches are slow (about 10 s) | That's the IIEST website's search speed, not your setup. |
| Windows: server fails to start in Claude Desktop | Use `"command": "cmd"` and `"args": ["/c", "npx", "-y", "github:cneuralnetwork/iiests-mcp"]`. |
| Something used to work and now errors | IIEST may have changed their website. Please [open an issue](https://github.com/cneuralnetwork/iiests-mcp/issues). |

**To remove it from Claude Code:** `claude mcp remove iiests -s user`. For other apps, delete the `"iiests"` entry from the config.

---

## Tools reference

These are the tools the assistant uses behind the scenes. You don't need to call them yourself.

| Tool | What it does |
|---|---|
| `list_updates` | Notice boards: tenders, jobs, admission and student notices, news, achievements, downloads, projects, patents, publications, placement records. Filter by category, year and keyword. |
| `latest_announcements` | The newest items across the site. |
| `get_page` | Any page as text (e.g. `feesstruc`, `ugadmission`, `hallresidence`, `library`), including department sections like "Faculty Members" or "Research Areas". |
| `list_departments` | Departments, schools, centres and cells. |
| `get_faculty_profile` | A faculty member's designation, department, contact details, publications, projects and more. |
| `list_events` | Upcoming and recent events. |
| `get_site_menu` | The site's full navigation, as a map of what's available. |
| `list_videos` | Video highlights from the homepage. |

---

## Run from source

```bash
git clone https://github.com/cneuralnetwork/iiests-mcp.git
cd iiests-mcp
npm install
claude mcp add iiests -- node "$(pwd)/index.js"
```

Everything lives in `index.js`. It calls the same public JSON API that the IIEST website's own pages use. Issues and pull requests are welcome.

---

## Disclaimer

This is an unofficial, community project and is not affiliated with or endorsed by IIEST Shibpur. It only reads information that is already public on [iiests.ac.in](https://www.iiests.ac.in). If the website changes, some features may stop working until this project is updated.

## License

[MIT](LICENSE)
