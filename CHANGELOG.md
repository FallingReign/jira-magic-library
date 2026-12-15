# Changelog

All notable changes to this project are documented here. Only tagged releases are listed.

## [3.1.2] - 2026-12-15

### Fixed
- Curly double quotes (“ ”) from Slack and other editors are now treated as `"` when they open or close a value in YAML, JSON and CSV input. Curly quotes inside text are kept. Curly single quotes are not changed, to protect apostrophes.

## [3.1.1] - 2026-12-15

### Fixed
- **User lookup on Jira Server/DC 10.3+** — User fields (Reporter, Assignee, etc.) searched Jira for every user with a `.` wildcard, then matched locally. Jira 10.3 caps user search at 100 results and returns nothing past that, so most users were "not found". The converter now sends the typed value as the search term and matches locally within Jira's results. Results are cached per lower-cased term.

### Changed
- **Typo tolerance is narrower** — Fuzzy matching only sees users Jira returned for the term. Jira matches the start of usernames, emails and name words, so a typo in the first letters (for example `fcalxite`) finds nobody. Typos later in the value still resolve.

## [3.1.0] - 2026-11-07

### Added
- **Grouped bulk create** — Every bulk create (flat, hierarchy and manifest retry) is sent in groups of `bulk.groupSize` rows, one request at a time, in row order. Default 10; allowed 1–50. Values outside that range, or non-integers, throw `ConfigurationError` when `JML` is constructed. Jira Cloud's OpenAPI description of `POST /rest/api/3/issue/bulk` says it "Creates upto 50 issues", so larger single requests failed on Cloud before.
- **`not_sent` outcome** — If a group request throws, rows already answered keep `created`/`failed`, that group's rows are `not_confirmed` (Jira may have processed it: timeout, abort, network failure, 5xx) or `not_sent` (Jira refused it with 401/403, so nothing was created), and every later row (including later hierarchy levels) is `not_sent`. Nothing more is sent. The run returns a result with `manifest.notSent` and `BulkResult.sendError` instead of throwing. Manifest retry resends `failed` and `not_sent` rows.
- **Exported types** — `ProgressUpdate`, `BulkRowOutcome` and `BulkConfig`.

### Changed
- **Progress from Jira's replies** — `onProgress` is called after each group returns, with counts from Jira's reply. `completed` counts created plus failed rows across all levels; new optional `created` and `failed` fields. `isStuck` is always `false` and deprecated.
- **No more retries of create requests** — `JiraClient` never resends a POST after a timeout, network error or 503, because Jira may have processed it. POST retries only on 429. GET, PUT and DELETE keep their retries; the 401 OAuth refresh retry is unchanged.
- **Timeouts** — Passing `onProgress` no longer sets the HTTP timeout to Infinity. Each group request uses `timeout.bulk` (default 30s).

### Removed
- **Label-marker progress tracking** — No `jml-job-*` labels, JQL polling or post-create label cleanup edits. Projects without Labels on the create screen, and users without edit permission, now work. `timeout.progressTimeout`, `timeout.progressPolling` and `timeout.cleanupMarkers` are deprecated no-ops kept for compatibility.

## [3.0.2] - 2026-11-06

### Fixed
- **Direct submission** — Creation (single, bulk, hierarchy and `validate: true` dry runs) no longer checks required fields. Blank values are still omitted, and Jira's own errors are reported. Required-field checks happen only in `jml.validate()`.
- **Blank Reporter** — `jml.validate()` no longer reports a blank Reporter as missing; Jira uses the submitting user. Fields like this are listed in `src/validation/serverFilledFields.ts`.

## [3.0.1] - 2026-11-05

### Fixed
- **Bulk row matching** — Bulk create results now map Jira's compact success list around failed request positions. When response counts, failure positions or created keys are inconsistent, affected rows are marked `not_confirmed` rather than assigned speculatively; manifest retries only resend confirmed failures.
- **Bulk hierarchy safety** — A child is not submitted unless its internal parent has a confirmed Jira key. Descendants of failed or unconfirmed parents are reported as blocked.

### Changed
- **Bulk result metadata** — Per-row outcomes, manifest `notConfirmed` indexes and `BulkResult.unmatchedKeys` are additive optional fields.

## [3.0.0] - 2026-09-04

### Fixed
- **Time Tracking** — Scalar estimates now produce the Jira time-tracking object. Quoted and unquoted YAML estimates work alike; nested and top-level estimate fields remain supported. Unknown nested fields produce an actionable error.
- **Optional fields** — Blank optional fields, including Sprint, are omitted during creation in JSON, YAML and CSV. Required fields are checked against Jira metadata; zero and false are retained.
- **Literal descriptions** — Bare and quoted `<<< >>>` blocks preserve quotes, paths, Unicode, whitespace and line endings without double escaping. Unclosed blocks report their location.
- **Validation without creation** — Validation cannot submit raw-input, bulk, hierarchy or retry batches. Preview and creation share field preparation, including the Jira address needed by field converters.
- **Progress cleanup** — A completed or stopped operation cannot leave a polling timer running. Slow polls do not overlap, and callback failures stop tracking.

### Changed
- **Breaking: standard parsing by default** — Valid JSON follows ordinary escaping rules. Free text is no longer trimmed or Unicode-normalized. Legacy quote repair requires `preprocessQuotes: true` and only runs after parsing fails. Literal blocks are protected from that repair.
- **Breaking: validation results** — Bulk validation returns `BulkValidationResult` with per-row payloads, errors and pending parent dependencies, instead of creation counts and a manifest. Preview includes `valid`; failed preparation returns an empty payload.
- **Field names** — Duplicate names after whitespace/Unicode normalization are rejected instead of silently overwriting fields.
- **Release checks** — Expanded regression and public API tests meet the existing coverage thresholds. Resolved existing lint errors without disabling checks.

See the [migration and SHGJiraTools handoff guide](docs/guides/upgrading-to-3.md).

## [2.2.0] - 2026-08-28

### Added
- **`issues.addAttachments()`** — Attach files to an existing issue by key. Accepts the same local-path and in-memory byte payloads as the create-time path, returning Jira's attachment metadata (`AttachmentUploadResult[]`) for each uploaded file.
- **`AttachmentUploader` export** — `AttachmentUploader` (value) is now exported from the package index for use in downstream tools that build on JML's multipart pipeline.

### Fixed
- **Actionable 403/413 upload errors** — A 403 during attachment upload now names the likely causes (attachments disabled for project, or missing *Create Attachments* permission). A 413 now names the cause (file exceeded the instance attachment size limit). Neither bare HTTP status is surfaced to callers.
- **URL-encoded path parameters** — `EndpointResolver` now applies `encodeURIComponent` to every interpolated issue key, project key, issue type ID, field ID and context ID (plus the `createmeta` query value), as does the IssueOperations attachment fallback path. Previously keys containing spaces or slashes produced malformed URLs.

### Changed
- **Attachment demo** — The interactive demo now offers an "Attach Files to Existing Issue" flow alongside the create-time flow.

## [2.1.0] - 2026-08-05

### Added
- **Single-issue attachments** — Create an issue with one or more local file paths or in-memory byte payloads with filename and MIME metadata.
- **Multipart Jira uploads** — Upload multiple attachments in one request using the existing authentication, retry, timeout, and error-handling pipeline.
- **Attachment demo** — Interactive demo flow for uploading local files, including multiple comma-separated paths.
- **Attachment API types** — Export normalized attachment input and upload-result types for integrations such as Slack workflow adapters.

### Changed
- **Issue creation** — Attachment uploads run after successful issue creation and return Jira attachment metadata on the created issue.
- **Bulk behavior** — Bulk and hierarchy creation now reject attachment inputs explicitly because this release supports single-issue attachments only.
- **Documentation** — Documented the post-create attachment flow and source-agnostic byte contract.

## [2.0.1] - 2026-07-15

### Fixed
- **Cloud adapter activation** — `CloudCreateAdapter` now activates after auto-detection (previously only worked with explicit `deployment: 'cloud'` config)
- **Bulk create endpoint** — Bulk issue creation now uses deployment-aware endpoint via `EndpointResolver` instead of hardcoded `/rest/api/2/issue/bulk`
- **Core converter Cloud compatibility** — All 12 hardcoded `/rest/api/2/` paths in UserConverter, ProjectConverter, IssueTypeConverter, SchemaDiscovery, and FieldResolver now route through `EndpointResolver` for correct Cloud v3 paths
- **User search Cloud support** — UserConverter uses `query` param (Cloud) vs `username` param (Server) with deployment-appropriate wildcard
- **`timeout.single` backward compat** — Restored as deprecated optional field in `TimeoutConfig` for downstream type compatibility

### Changed
- **ConversionContext** — Now carries optional `endpointResolver` so all field converters can access deployment-aware endpoints
- **SchemaDiscovery** — Accepts optional `EndpointResolver` for deployment-aware createmeta paths
- **FieldResolver** — Accepts optional `EndpointResolver` for project/issue-type resolution paths
- **JiraBulkApiWrapper** — `createBulk()` accepts per-call endpoint override parameter

## [2.0.0] - 2026-07-15

### Added
- **Jira Cloud support** — JML now supports both Jira Cloud and Server/DC from a single API surface with automatic deployment detection
- **Auth strategies** — Discriminated union auth config supporting PAT (Server/DC), Basic Auth with API token (Cloud), and OAuth 2.0 with automatic token refresh (Cloud)
- **Deployment auto-detection** — Automatically detects Cloud vs Server from `/serverInfo` response; manual override available via `deployment` config
- **Endpoint resolver** — Centralized, deployment-aware URL builder replaces all hardcoded `/rest/api/2/` paths; Cloud defaults to API v3, Server to v2
- **Pluggable cache interface** — `CacheAdapter` interface with `InMemoryCache` (new) and `RedisCache` (updated) implementations; supports TTL and prefix-based invalidation
- **Project discovery** — `jml.projects.list()`, `jml.projects.search(query)`, `jml.projects.get(key)` with Cloud pagination support
- **Issue type discovery** — `jml.issueTypes.list(projectKey)`, `jml.issueTypes.resolve(projectKey, fuzzyName)` with team-managed/company-managed Cloud awareness
- **Field metadata discovery** — `jml.fields.getForContext(projectKey, issueType)`, `jml.fields.getCustomFields(projectKey)`, `jml.fields.getRequired(projectKey, issueType)` with Cloud field context API support
- **User resolution** — `jml.users.resolve(query)`, `jml.users.search(query)` converting email/display name to Cloud `accountId` or Server username
- **Field option resolution** — `jml.resolve.fieldOption(fieldId, fuzzyValue, projectKey, issueType)` resolving text to select/multiselect/cascading option IDs via Cloud contexts
- **Entity resolution** — `jml.resolve.priority(text)`, `jml.resolve.status(text, projectKey)`, `jml.resolve.component(text, projectKey)`, `jml.resolve.version(text, projectKey)` for all common Jira entities
- **ADF converter** — Automatic plain text and markdown to Atlassian Document Format conversion for Cloud v3 rich text fields (description, comments, environment)
- **Cloud create adapter** — Transparently adapts issue payloads for Cloud (accountId for users, ADF for text, correct endpoint routing)
- **Error normalization** — Jira create errors normalized into structured `NormalizedError[]` with row index, field ID, error code (`REQUIRED_FIELD`, `INVALID_VALUE`, `PERMISSION_DENIED`, etc.), and human-readable messages
- **Payload preview** — `jml.issues.preview(input)` returns fully resolved payload with per-field resolution details and confidence scores without submitting to Jira
- **Cache invalidation** — `jml.invalidateCache(options)` with targeted invalidation by project, users, fields, or all

### Changed
- **Auth config format** — Now uses discriminated union: `{ type: 'pat', token }`, `{ type: 'basic', email, apiToken }`, or `{ type: 'oauth2', accessToken, ... }`. Legacy `{ token: 'x' }` format still accepted with deprecation warning via `migrateConfig()`
- **JiraClient** — Refactored to use AuthStrategy pattern; supports OAuth2 401-retry with automatic token refresh
- **IssueOperations** — Integrated CloudCreateAdapter for deployment-aware payload building; uses EndpointResolver for all API paths

### Deprecated
- **Legacy auth config** — `{ token: 'string' }` format is deprecated; use `{ type: 'pat', token: 'string' }` instead. Migration helper `migrateConfig()` converts automatically with a console warning.

## [1.8.1] - 2026-03-25

### Fixed
- **Timeout configuration ignored** - `config.timeout.default` and `config.debug` were silently dropped when `JML` constructed its internal `JiraClientImpl`, causing all HTTP requests to always use a hardcoded 10s timeout regardless of what the user configured. The full config is now forwarded correctly.

### Removed
- **`TimeoutConfig.single`** - Removed unused `single` field from `TimeoutConfig`. Single-issue operations use `timeout.default`; this field was defined but never read.

## [1.8.0] - 2026-03-20

### Added
- **Sprint field support** - Sprint fields (identified by `schema.custom = com.pyxis.greenhopper.jira:gh-sprint`) are now converted correctly using a dedicated `SprintConverter`
  - **Numeric ID fast path** - Integer (`Sprint: 13772`) and numeric string (`Sprint: "13772"`) inputs bypass all API calls entirely and are passed through as plain integers
  - **Sprint name lookup** - Non-numeric strings (e.g. `Sprint: "REX_BX_Zodiac_2026_Sprint_4"`) are resolved to an integer ID via the Agile REST API (`/rest/agile/1.0/board` → `/sprint`)
  - Lookup searches **active and future sprints only** — closed/historical sprints are intentionally excluded to prevent multi-minute hangs on projects with many historical boards
  - Full SWR (stale-while-revalidate) caching at project scope — same pattern as user lookup
  - Object passthrough: `{ id: 13772 }` is accepted directly

### Changed
- **Sprint board iteration order** - Boards are now sorted before fetching sprints:
  - MRU (most-recently-used) hint: after each successful sprint name resolution, the matched sprint's board ID is stored in cache and checked first on subsequent cold-miss lookups
  - Remaining boards sorted by ID descending (newer boards are more likely to have active sprints)
  - Early exit: the board loop stops as soon as any sprint on the current board matches the target name, then fires a background full-fetch to warm the cache for the next lookup
- **Kanban boards excluded** - Board API call now passes `type=scrum` to exclude Kanban boards upfront; Kanban boards reject the sprint endpoint with 400 "The board doesn't support sprints"
- **Graceful per-board error handling** - If any individual board returns 400 or 404 for its sprint endpoint, that board is skipped and iteration continues rather than aborting the entire lookup

### Fixed
- **Redis permanently disabled spam** - After `retryStrategy` exhausts its retry limit, `get()` and `set()` now short-circuit silently instead of logging a `Connection is closed` error on every subsequent cache operation



### Fixed
- **Literal control characters in JSON strings (Slack Workflow Builder bug)** - Slack Workflow Builder can inject raw newlines directly inside JSON string literals (e.g. `"assignee": {"name": "\n   username\n   "}`), producing an invalid JSON error (`Bad control character in string literal`) before JML could sanitise the value. The JSON pre-processing stage now detects this error and escapes all literal `\n`, `\r`, and `\t` characters inside quoted strings before retrying `JSON.parse`. The existing `sanitizeValues` pass then trims the resulting leading/trailing whitespace as normal.

## [1.7.7] - 2026-02-26

### Fixed
- **Single-quoted YAML values with even count of internal apostrophes** - The quote preprocessor's even/odd heuristic incorrectly entered multiline mode when a single-quoted value contained an even number of apostrophes (e.g., `Description: 'is it if i add a ' maybe'`), causing the next field to be swallowed into the value. Fixed by always closing single-quoted values at the last apostrophe with nothing after it, regardless of count.
- **Single-quoted keys/values in JSON-like input** - The JSON preprocessor now handles single-quoted keys and values (e.g., `{'Description': 'value with ' apostrophe'}`), normalising them to standard double-quoted strings while correctly detecting closing apostrophes via structural boundary detection. Mixed `"..."` and `'...'` fields in the same document are fully supported.
## [1.7.6] - 2026-02-23

### Added
- **Debug logging for HTTP client** - Set `debug: true` in config to log all HTTP requests and responses to the console
  - Request log format: `[JML DEBUG] METHOD url`
  - Response log format: `[JML DEBUG] status METHOD url`
  - No output when `debug` is omitted or `false` (default)

### Fixed
- **Preprocessor ordering** - Quote preprocessing now runs before custom block preprocessing, preventing double-escaping of backslashes in custom block content
- **Backslash literal treatment** - User-typed backslash sequences (`\n`, `\t`, etc.) are now always preserved as literal characters, never interpreted as escape sequences
  - Input containing `\n` produces a literal backslash-n in the output, not a newline
  - Real newlines and tabs in input values continue to be preserved as-is

## [1.7.5] - 2026-02-20

### Fixed
- **Unified canonicalization pipeline for backslash escaping** - All input paths now get consistent treatment
  - Custom blocks (`<<< >>>`) now double all backslashes before wrapping content in quotes. Block content is raw/literal, so `C:\Users\name` correctly becomes `C:\\Users\\name` in the quoted output, surviving YAML/JSON parsing as the intended literal string
  - JSON inline values now call `escapeInvalidBackslashes` at the quote-preprocessor stage (Step 2), matching the YAML path. Previously JSON relied solely on the Step 4 retry fallback
  - The retry fallback in `parseJSONContent` has been demoted to a genuine last resort rather than the primary path
  - Previously: YAML fixed backslashes at Step 2, JSON fixed them only at Step 4, custom blocks fixed nothing. Now all three paths follow the same rule: *escape invalid backslashes at the point of quoting*

## [1.7.4] - 2026-02-20

### Fixed
- **Invalid backslash sequences in JSON double-quoted values** - Applied the same backslash-escape fix that was added for YAML (v1.7.3) to the JSON parsing path
  - `JSON.parse` now retries with `fixInvalidJsonEscapes()` when it encounters an invalid escape sequence
  - Handles Windows paths (`C:\Users\name`) and other `\X` sequences that are not valid JSON escapes
  - Backslash fixing is deferred to the retry path only — the quote preprocessor is unchanged, preserving already-valid JSON
- **Shared `escapeInvalidBackslashes` utility** - Extracted common backslash-sanitisation logic into an exported function
  - `escapeInvalidBackslashes(content, 'yaml' | 'json')` handles both YAML and JSON escape rule sets
  - Uses pair-aware regex (`\\(\\)|...`) so `\\` (valid escaped backslash) is never corrupted by re-evaluating its second `\`
  - Used by `escapeQuotesYaml`, `fixInvalidYamlEscapes`, and the new `fixInvalidJsonEscapes`

## [1.7.3] - 2026-02-20

### Fixed
- **Redis authentication support** - Added `redis.url` parsing and `password` field support for authenticated Redis connections
  - New `redis.url` config option accepts connection strings like `redis://:password@host:6379`
  - URL parsing automatically extracts host, port, and password
  - Explicit `redis.host`, `redis.port`, `redis.password` fields override URL values when both are set
  - Fixes issue where `password` field was silently ignored
- **Custom block preprocessor closing delimiter** - Fixed premature block closure when content contains `>>>>+` patterns
  - Lines starting with `>>>>` (4+ angle brackets) no longer prematurely close `<<<`/`>>>` blocks
  - Regex now requires exactly `>>>` (not followed by another `>`) to close blocks
  - Fixes parsing errors in content with patterns like `>>>>>> some text`

### Changed
- Updated README configuration table to document actual `redis.*` fields (removed non-existent `redis.tls`)

## [1.7.2] - 2026-02-19

### Fixed
- **Excessive console logging during bulk operations** - Reduced terminal spam from hundreds of log lines to silent operation (unless errors occur)
  - Cache refresh logs (`[CACHE] Starting refresh`, `Refresh complete`) now only output when `debug: true`
  - Converter warnings (`No converter for type 'any'`) now only output when `debug: true`
  - User cache status logs (`📦 [UserCache] HIT`) removed entirely (redundant with cache layer logging)
  - Cache refresh failures still always log warnings (error visibility preserved)
  - 88-issue bulk operation: Hundreds of repetitive logs → Clean console output

### Changed
- `RedisCache` constructor now accepts optional `debug` parameter (defaults to `false`)
- `ConverterRegistry` constructor now accepts optional `debug` parameter (defaults to `false`)
- Cache and converter logging behavior now respects `config.debug` setting

## [1.7.1] - 2026-02-19

### Fixed
- **HTTP timeout conflict with progress tracking** - Bulk operations now complete successfully even when progress is slow
  - HTTP timeout automatically disabled when `onProgress` callback is provided
  - Operations can run indefinitely (hours/days) as long as progress continues
  - Progress-based timeout (120s since last issue) remains as safety mechanism
  - Fixes issue where large bulk operations timed out despite making continuous progress

### Changed
- HTTP timeout behavior for progress-tracked operations uses `Infinity` internally
- Enhanced `TimeoutConfig` documentation to clarify automatic timeout behavior

## [1.7.0] - 2026-02-13

### Added
- **Progress Tracking for Bulk Operations** - Real-time progress monitoring during long-running bulk operations
  - New `onProgress` callback receives progress updates during bulk operations
  - Progress-based timeout monitoring tracks time since last issue created
  - Automatic label marker injection and cleanup for progress detection
  - Configurable via `timeout.progressTimeout`, `timeout.progressPolling`, `timeout.cleanupMarkers`
  - Works with both flat and hierarchical bulk operations
- **Issue Search API with Raw JQL Support** - Flexible search with dual-mode operation
  - New `jml.issues.search()` method for searching issues
  - **Raw JQL mode**: Pass `jql` parameter for full control (`jql: "project = PROJ AND cf[10306] = value"`)
  - **Object mode**: Pass field names/values for simple queries
  - Supports custom fields, complex operators, and advanced JQL logic
  - Date filtering with `createdSince`, customizable limits and ordering

### Changed
- `IssueOperations.createBulkHierarchy` now accepts optional `options` parameter for progress tracking
- Progress tracking enabled by default, disable via `timeout.cleanupMarkers: false`
- `IssuesSearchOptions` interface supports `jql?: string` for raw queries

## [1.6.0] - 2025-02-12

### Added
- **Configurable HTTP timeouts** - New `timeout` configuration option for fine-grained control over request timeouts
  - `timeout.default` - Default timeout for all requests (10s default)
  - `timeout.bulk` - Timeout for bulk operations (30s default, up from 10s)
  - `timeout.single` - Timeout for single issue creation (10s default)
  - Per-request timeout overrides available on all HTTP methods
  - Fully backwards compatible - no configuration required
- 22 comprehensive unit tests for timeout configuration covering all edge cases and backwards compatibility

### Changed
- **Bulk operations now default to 30 seconds** (up from 10s) - Provides immediate relief for slow JIRA instances or large bulk operations without configuration

## [1.5.1] - 2025-12-10

### Fixed
- **Project matching bug when name equals key** - Fixed edge case where projects with identical name and key (e.g., 'HELP') caused duplicate entries leading to false "ambiguous match" errors
- **Project lookup optimization** - Eliminated unnecessary data transformation; now uses JIRA project objects directly in native format (`{id, key, name}`)
- **Enhanced project matching** - Added support for matching projects by JIRA's internal ID field (e.g., '10001') in addition to key and name

### Changed
- Simplified project resolution logic to pass JIRA data through unchanged, improving maintainability and reducing edge cases

## [1.5.0] - 2025-12-08

### Added
- **Custom block syntax for multiline content** - New `<<<` / `>>>` delimiters for embedding multiline content without manual escaping
  - Supported in YAML, JSON, and CSV formats
  - Format-specific handling: YAML/JSON convert newlines to `\n` escape sequences, CSV preserves actual newlines per RFC 4180
  - Preserves line endings (CRLF/LF/CR) automatically
  - Trims only empty first/last lines, preserves internal whitespace exactly
  - Works with both bare blocks (`<<<content>>>`) and quoted blocks (`"<<<content>>>"`)
- **Unified debug logging infrastructure** - Comprehensive logging system for troubleshooting library behavior
  - New `debug.enabled` and `debug.namespaces` config options
  - Logs cache operations, HTTP requests, field resolution, conversions, and more
  - Zero overhead when disabled (fast path optimization)
- New `preprocessCustomBlocks` export for direct access to custom block preprocessing
- New `preprocessCustomBlocks?: boolean` option in InputParser config (default: `true`)

### Changed
- **Enhanced workflow validator** - Now recognizes documented coverage exceptions in story files
- InputParser preprocessing pipeline now runs custom block preprocessing before quote preprocessing

### Fixed
- **Quote preprocessor TypeScript error** - Fixed unused function warning in quote-preprocessor.ts

## [1.4.1] - 2025-12-08

### Fixed
- **Quote preprocessor handles content that looks like YAML keys** - Fixed multiline quote detection to correctly identify closing quotes when content inside quoted values contains patterns like `Keys:`, `Links:`, or `Manifest:` that look like YAML keys but are actually part of the value content (common in Slack variable replacements)

## [1.4.0] - 2025-12-07

### Added
- **Automatic quote preprocessing** - Library automatically escapes unescaped quotes in YAML, JSON, and CSV input before parsing
- New `preprocessQuotes` and `preprocessQuotesWithDetails` exports for direct access to preprocessing
- New `preprocessQuotes?: boolean` config option to enable/disable preprocessing (default: `true`)
- Handles multiline values, code blocks, markdown content with embedded quotes
- Preserves line ending style (CRLF/LF/CR) during preprocessing

### Changed
- InputParser now preprocesses all input transparently before parsing
- Debug logging when preprocessing modifies input: `"Input required quote preprocessing for {format} format"`

## [1.3.1] - 2025-12-06

### Added
- **New cascading select delimiters** - Support `>` and `|` as delimiters (e.g., `"Design > Level"`, `"Design | Level"`)
- **Fallback delimiter detection** - Automatically split on any single non-alphanumeric separator group when standard delimiters aren't used (e.g., `"Design - Level"`, `"Product Design & Level One"`)
- **Ambiguity detection** - Helpful error messages when input has multiple potential split points (e.g., `"Product-Design - Level-One"`)

### Fixed
- **Cascading select with hyphens** - Values like `"Design - Level"` now correctly resolve to parent/child instead of failing with "not found"

## [1.3.0] - 2025-12-05

### Added
- **Fuzzy user matching** - Typos like "Jon Smith" now resolve to "John Smith" automatically
- New `fuzzyMatch.user.enabled` config option (default: `true`)
- New `fuzzyMatch.user.threshold` config option (0.0-1.0, default: `0.3`)
- Fuzzy matching works with displayName, email, and username fields
- Integrated with existing ambiguity policies (`first`, `error`, `score`)

### Changed
- User matching now falls back to fuzzy matching when exact match fails
- Performance: fuzzy matching over 10k users completes in <500ms

## [1.2.1] - 2025-12-03

### Fixed
- FieldResolver now resolves project/issueType using fuzzy matching against JIRA data
- Projects can be specified by name (e.g., `"Engineering"`) in addition to key
- Issue types are fuzzy matched with typo tolerance (e.g., `"storey"` → `"Story"`)
- Added caching for project list (15 min TTL) to reduce API calls

## [1.2.0] - 2025-12-03

### Added
- Universal `extractFieldValue` utility for consistent JIRA API object format handling
- All lookup converters now accept raw JIRA API formats (e.g., `{ id: "10001" }`, `{ name: "High" }`)

### Changed
- Refactored 8 converters to use shared extraction logic (Option, Priority, Component, Version, User, Project, IssueType, OptionWithChild)

## [1.1.5] - 2025-12-03

### Fixed
- UserConverter now resolves `{ name: ... }` objects instead of passing through

## [1.1.4] - 2025-12-03

### Changed
- Optimized timestamp generation in bulk manifest creation
- Added passthrough support for raw JIRA API formats in IssueOperations

## [1.1.2] - 2025-12-02

### Fixed
- Ignore blank or null parent values in FieldResolver

## [1.1.1] - 2025-12-01

### Changed
- Enhanced hierarchy level detection with normalized UID/parent references
- Improved API documentation and usage examples

## [1.1.0] - 2025-11-28

### Added
- **Hierarchy bulk import** - Create issues with parent/child relationships using UID references
- Automatic topological sorting for correct creation order
- Circular dependency detection
- Hierarchy-aware retry with UID→key mappings
- Demo-app integration for hierarchy workflows

## [1.0.2] - 2025-11-24

### Changed
- Internal version bump

## [1.0.1] - 2025-11-24

### Changed
- CI improvements for docs publishing

## [1.0.0] - 2025-11-24

### Added
- Initial public release
- Schema discovery and Redis caching
- Human-readable input parsing (CSV/JSON/YAML)
- Field conversion with fuzzy name matching
- Bulk create with manifest tracking and retry support
- Schema-only validation mode
- Interactive demo application
