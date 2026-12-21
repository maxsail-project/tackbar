# TackBar — Solution Overview

**Status:** Informational map of the accepted current solution; not a separate functional contract.

This diagram provides a navigational overview of TackBar's main functional
responsibilities and their relationships. It is intentionally schematic:
arrows indicate relevant relationships or data/control flows, not individual
API calls, exact runtime execution order, deployment topology, or a complete
software-component inventory.

The eight domain specifications linked below remain authoritative for their
respective behavior. An approved change to a domain must be reflected in its
own current specification; this overview is updated only when that change
materially affects the map.

## Functional map

```mermaid
flowchart TB
  subgraph ACQUISITION["Track acquisition and ingestion"]
    direction LR
    OVH["OVH mailbox / IMAP"]
    UPLOAD["Protected Admin upload"]
    PIPE["Acquire, parse and normalize"]
    OVH --> PIPE
    UPLOAD --> PIPE
  end

  subgraph CORE["TackBar domain and backend services"]
    direction LR
    SAILOR["Sailor"]
    BOAT["Boat (optional)"]
    ACT["Activity / normalized track"]
    MATCH["Session matching"]
    SES["Session"]
    ANALYTICS["Maneuver analytics / artifacts"]
    CONTEXT["Session context enrichment"]
    COURSE["Session course contexts (per race)"]
    ACCESS["Consent and purpose-specific capabilities"]
    API["FastAPI: authorized read, personal writes / Admin APIs"]
    EMAIL["Backend outbound email: consent requests, technical notices, Session results and welcome"]
    STORE[("Private persistence: JSON metadata, CSV.GZ tracks, originals, artifacts")]

    SAILOR -->|"owns"| ACT
    SAILOR -->|"catalogue owner; legacy Boats unowned"| BOAT
    BOAT -.->|"optional sailing context"| ACT
    ACT --> MATCH --> SES
    ACT --> ANALYTICS
    SES --> CONTEXT
    SES -->|"owns, one per race"| COURSE
    COURSE --> STORE
    COURSE --> API
    ACT --> STORE
    SES --> STORE
    ANALYTICS --> STORE
    ACCESS -->|"enforces shared visibility"| API
    SES --> API
    ANALYTICS --> API
    CONTEXT --> API
    API --> STORE
    ACCESS --> EMAIL
  end

  subgraph WEB["React / TypeScript web experience"]
    direction LR
    CONSENT["Web consent"]
    PERSONAL["Personal TackBar / Sessions, Activities, Boats and Profile"]
    VIEWER["Session Viewer: map, UTC window, compare, replay"]
    ADMIN["Protected Admin"]
  end

  PIPE --> ACT
  PIPE --> STORE
  PIPE --> EMAIL
  CONSENT --> API
  PERSONAL --> API
  VIEWER --> API
  ADMIN --> API
  ADMIN --> UPLOAD
  ADMIN -.->|"GeoRacing course import, review and attach"| COURSE
  PERSONAL -.->|"opens only a usable shared Session link"| VIEWER

  GEO["Geoapify"] -.-> CONTEXT
  METEO["Open-Meteo"] -.-> CONTEXT
  EMAIL --> SMTP["SMTP"] --> RECIPIENTS["Email recipients"]
```

## Reading the map

- **Track processing and sharing are separate:** consent does not block
  technical ingestion or Session matching. The backend enforces current
  `ACTIVE`-only visibility in shared Session responses.
- **Sailor, Boat, Activity and Session are distinct domain concepts.**
  A Sailor may own a Boat catalogue; legacy Boats remain unowned. An Activity
  belongs to one Sailor, may reference a Boat, and is associated with at most
  one Session.
- **Personal TackBar includes participation history, Activity Boat/Device editing, Boat and Default Boat management, and optional Sailor name editing.**
  Opening a Session still requires a currently usable shared capability.
  Original Session, Personal, consent-request and temporary-QR credentials
  serve different purposes.
- **Personal writes use the current personal capability.** The backend
  authorizes Activity Boat and Device-label edits, owned Boat management,
  optional default-Boat updates and the Sailor's own optional name edit.
- **The Viewer uses one ephemeral shared GPS/UTC Analysis Window,**
  analytically compares at most two selected Activities in its ordinary views, and supports replay.
  The selected Start's Fleet table is the bounded exception for SOG Gun,
  ΔSOG 15s, Cross, Dist and Line readings across visible Activities. The Viewer does not persist
  the selected analysis window as a domain entity.
  During explicit Start context, its optional Fleet SOG overlay shows authorized
  contextual Activities on that same window without expanding other analytics.
  The paused Fleet Analysis panel also provides bounded accumulated progress,
  distance and speed readings across authorized visible Activities, with a
  factual Insights summary and one selectable chart over the same paused snapshot.
- **Maneuver analytics are evidence-based.** Candidate events are not
  automatic tack/gybe classifications.
- **Session context is optional.** Historical/modelled weather and marine
  values are not onboard measurements. Persisted modelled wind can orient
  the Viewer map as TWD and, with any labelled Viewer correction, feed the
  Viewer's ephemeral wind-relative window context; backend maneuver
  analytics do not consume it.
- **Course contexts are Admin-attached and descriptive.** An Admin turns a
  GeoRacing elements export into a reviewed course and attaches it to a
  Session; the Viewer draws its marks and lines at replay time through the
  shared reads. An Admin-entered gun also supplies a Session Start from the
  course start line, replacing inferred Starts within that course's time range.
  A course never creates, splits or merges Activities or
  Sessions.
- **Providers and storage are backend concerns.** The frontend consumes
  APIs, not private files; acquisition and context providers remain replaceable.
- **Consent and outbound email use backend boundaries.** Web consent reaches
  the backend through its API; backend email delivery passes through SMTP to
  recipients. Email categories and consent behavior are defined in the
  [Access and Consent](access-and-consent.md) and
  [Ingestion and Data](ingestion-and-data.md) specifications.

## Authoritative specifications

| Area in the map | Governing current specification |
| --- | --- |
| Sailor, Boat, Activity, Session and matching | [Domain and Sessions](domain-and-sessions.md) |
| Acquisition, parsing, normalization and persistence | [Ingestion and Data](ingestion-and-data.md) |
| Consent, visibility and capabilities | [Access and Consent](access-and-consent.md) |
| Shared Viewer, selection, UTC analysis and replay | [Session Viewer](session-viewer.md) |
| Maneuver detection, measures and artifacts | [Analytics](analytics.md) |
| Personal history, own context and profile | [Personal TackBar](personal-tackbar.md) |
| Protected operations, manual upload and course import | [Admin](admin.md) |
| Geography and historical weather/marine context | [Session Context](session-context.md) |

## Maintenance

Keep this page **descriptive, compact and non-normative**. When a scoped,
approved change alters the main modules or their relationships:

1. Update the authoritative affected specification as required by the
   approved Issue or task and repository governance.
2. Adjust the Mermaid source here in the **same authorized documentation
   scope**, without introducing new product guarantees.
3. Review that the diagram remains consistent with the corresponding
   implementation evidence and avoids depicting deferred integrations
   as delivered.

A Miro or other whiteboard representation is a collaborative copy, not the
source of truth for this Markdown/Mermaid diagram.
