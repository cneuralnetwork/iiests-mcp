# iiests-mcp

An MCP server for the IIEST Shibpur website (https://www.iiests.ac.in). It reads the same JSON API the site's own pages use, through the site's public `/api/backend` proxy. No API key needed.

## Tools

| Tool | What it does |
|---|---|
| `list_updates` | Search and page through notice boards: tenders, jobs, admission and student notices, news, achievements, downloads, projects, patents, publications, placement records. Filter by type, category, year and keyword. |
| `latest_announcements` | Newest items across the site (the homepage ticker). |
| `get_page` | Any content page as text (director, ugadmission, feesstruc, hallresidence, library, ...) by slug, path or URL. On department pages, pass `section` such as "Faculty Members", "Research Areas" or "Laboratory". |
| `list_departments` | Departments, schools, centres and cells, with their slugs. |
| `get_faculty_profile` | A faculty member by id (from `/en/faculty/<id>`): designation, department, contact details, and profile tabs (About, Publications, Projects, Scholars, ...). |
| `list_events` | Upcoming and recent events, or one event by id. |
| `get_site_menu` | The site's full navigation tree. |
| `list_videos` | Homepage video highlights. |

All tools take `locale`: `en` (default), `hi` or `bn`.

## Setup

Requires Node 18 or later. No clone needed: `npx` fetches and runs it straight from GitHub.

### Claude Code

```bash
claude mcp add iiests -- npx -y github:cneuralnetwork/iiests-mcp
```

### Claude Desktop, Cursor and other MCP clients

Add this to the client's MCP config (for Claude Desktop, `claude_desktop_config.json`):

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

### From a clone

```bash
git clone https://github.com/cneuralnetwork/iiests-mcp.git
cd iiests-mcp
npm install
claude mcp add iiests -- node "$(pwd)/index.js"
```

## Example questions

- "Any new tenders from IIEST this week?"
- "Show the latest admission notices."
- "Who are the faculty in Computer Science and Technology?"
- "What's the fee structure for B.Tech?"
- "What events are coming up at IIEST?"

## Notes

- Keyword search (`list_updates` with `search`) takes about 10 seconds and needs a `type`. Searching without one times out on IIEST's side.
- The site's global search endpoint is broken on their side (it always times out), so this server doesn't use it.
- This is an unofficial project, not affiliated with IIEST Shibpur. It reads public data from an undocumented API. If IIEST changes their backend, some tools may break.

## License

MIT
