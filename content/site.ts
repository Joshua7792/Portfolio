import "server-only";
import { siteSchema } from "./schema";

/* Ported verbatim from artifacts/content/content.md (v3 rails, 2026-10-21). The object stays plain JSON:
   artifacts/audit-content.mjs parses it from this file. */
export const site = siteSchema.parse(
{
  "meta": {
    "siteTitle": "Joshua Santiago | Technology, AI and automation",
    "siteDescription": "Technology, AI and automation for a construction office in Puerto Rico. Reporting platform, safety approval app and AI agent workflows, with the numbers.",
    "ogTitle": "Joshua Santiago: what I built, with the numbers",
    "ogDescription": "Work systems, software, schoolwork and labs: a reporting platform, a safety approval app, an agent operating system and a negative LLM evaluation.",
    "name": "Joshua Santiago",
    "roleLine": "HSE & Admin · AI Developer & Automation · IT at Jacobs, Puerto Rico.",
    "location": "Guaynabo, Puerto Rico",
    "links": {
      "github": "https://github.com/Joshua7792",
      "linkedin": "https://www.linkedin.com/in/joshua-santiago00",
      "resumePdf": "/resume/joshua-santiago-resume.pdf"
    }
  },
  "stages": {
    "items": [
      {
        "id": "intro",
        "label": "Intro"
      },
      {
        "id": "about",
        "label": "About"
      },
      {
        "id": "stack",
        "label": "Stack"
      },
      {
        "id": "work",
        "label": "Work"
      },
      {
        "id": "record",
        "label": "Record"
      },
      {
        "id": "resume",
        "label": "Resume"
      }
    ],
    "ctaLabel": "Download Resume"
  },
  "hero": {
    "name": "Joshua Santiago",
    "lead": {
      "before": "I run ",
      "words": [
        "technology",
        "AI",
        "automation"
      ],
      "after": " for a construction office in Puerto Rico.",
      "full": "I run technology, AI and automation for a construction office in Puerto Rico."
    },
    "sub": "I map how project teams work, then build the systems that replace the manual steps.",
    "ctaLabel": "Download Resume"
  },
  "about": {
    "heading": "I build the tools my office runs on",
    "paragraphs": [
      "I build software that takes repetitive work off people's desks: reporting pipelines, safety approval apps and agent workflows. I write the tests as I build, because people rely on these tools to do their jobs.",
      "At Jacobs I work across HSE, admin and IT at the same time, so I see where the manual work hides. I gather what project leadership, project controls and HSE need, map how the work runs today, then build the replacement. The reporting platform I built is in active use.",
      "I write TypeScript and Python and build with Claude Code every day. Holberton trained me in programming first and then in cybersecurity, so access rules go into the first version: the job hazard analysis app I'm building enforces separation of duties at every review step.",
      "Right now that app is in testing with the team. On this site you can open a demo of the reporting platform running on synthetic data."
    ],
    "chips": [
      "Bilingual EN / ES",
      "Azure AZ-204 certified",
      "Tulip Advanced certified",
      "Claude Code, every day"
    ],
    "avatar": {
      "alt": "A friendly 3D robot waving",
      "credit": "3D model: RobotExpressive by Tomás Laulhé (Quaternius), CC0; face morphs by Don McCurdy"
    }
  },
  "work": {
    "sectionHeading": "Work, with the numbers",
    "railIntro": "Systems I built at work, software I build and run, my Holberton schoolwork and a few side labs. Every number was counted from code, logs, git history or the GitHub API.",
    "rails": [
      {
        "id": "work-systems",
        "heading": "Work systems",
        "intro": "Built for my employers. The source stays private; where a demo exists, it runs on synthetic data.",
        "cards": [
          {
            "slug": "ejha-process",
            "name": "Job hazard analysis approval app",
            "summary": "A job hazard analysis form and its review steps, built as a tested standalone web app.",
            "status": "Prototype, in team testing",
            "tags": [
              "React",
              "TypeScript",
              "zod",
              "Vitest",
              "Playwright"
            ],
            "stats": [
              {
                "value": "248",
                "label": "unit tests, as recorded"
              },
              {
                "value": "100%",
                "label": "line coverage on the core"
              },
              {
                "value": "3",
                "label": "review roles in the workflow"
              }
            ],
            "actions": [
              {
                "kind": "open",
                "href": "/work/ejha-process"
              },
              {
                "kind": "private",
                "label": "Code private (employer)"
              }
            ]
          },
          {
            "slug": "jacobs-reporting-platform",
            "name": "Jacobs reporting and compliance platform",
            "summary": "Excel and P6 exports in, one zero-install 26-view dashboard out.",
            "status": "In production",
            "tags": [
              "Python",
              "openpyxl",
              "FastAPI",
              "JavaScript",
              "SVG charts"
            ],
            "stats": [
              {
                "value": "26",
                "label": "hash-routed views"
              },
              {
                "value": "2,409",
                "label": "lines of Python ETL"
              },
              {
                "value": "0",
                "label": "installs to open it"
              }
            ],
            "actions": [
              {
                "kind": "open",
                "href": "/work/jacobs-reporting-platform"
              },
              {
                "kind": "demo",
                "href": "/demo/jacobs-platform"
              },
              {
                "kind": "private",
                "label": "Source private · demo runs on synthetic data"
              }
            ]
          },
          {
            "slug": "tulip-mes",
            "name": "Tulip MES apps",
            "summary": "Paper shop-floor records rebuilt as validated, step-driven Tulip apps.",
            "status": "Shipped",
            "tags": [
              "Tulip",
              "Jira",
              "UAT",
              "Audit trails"
            ],
            "stats": [
              {
                "value": "2",
                "label": "Tulip developer certifications"
              },
              {
                "value": "UAT",
                "label": "supported before production release"
              },
              {
                "value": "Audit trail",
                "label": "capture built into the apps"
              }
            ],
            "actions": [
              {
                "kind": "open",
                "href": "/work/tulip-mes"
              },
              {
                "kind": "private",
                "label": "Code private (employer)"
              }
            ]
          }
        ]
      },
      {
        "id": "software",
        "heading": "Software development",
        "intro": "Tools I build or run with Claude Code. Language shares come from each public repo on GitHub.",
        "cards": [
          {
            "slug": "joshua-os",
            "name": "Joshua-OS",
            "summary": "My Claude Code operating system: rules, SOP, agents and parallel worktree lanes.",
            "status": "In production",
            "tags": [
              "Claude Code",
              "Bash",
              "PowerShell",
              "Python",
              "GitHub Actions"
            ],
            "stats": [
              {
                "value": "190",
                "label": "commits since Aug 19, 2026"
              },
              {
                "value": "27",
                "label": "parallel worktree lanes merged"
              },
              {
                "value": "66",
                "label": "subagents assembled and operated, many from plugins"
              }
            ],
            "actions": [
              {
                "kind": "open",
                "href": "/work/joshua-os"
              },
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/agent-os-showcase"
              }
            ]
          },
          {
            "slug": "jev-eval-harness",
            "name": "LLM evaluation harness",
            "summary": "A pre-registered test of a commercial judgment model on BTC direction and regime, with a sealed holdout, cached replays and bootstrap confidence intervals. The model did worse than always guessing up.",
            "status": "Paper / sandbox",
            "tags": [
              "Python",
              "pytest",
              "LLM evaluation",
              "Bootstrap CIs"
            ],
            "stats": [
              {
                "value": "17,005",
                "label": "scored model calls, 0 errors"
              },
              {
                "value": "0.848",
                "label": "regime Brier score vs 0.466 for the base rate"
              },
              {
                "value": "1,275",
                "label": "tests passing, as recorded"
              }
            ],
            "actions": [
              {
                "kind": "open",
                "href": "/work/jevtrade"
              },
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/jev-eval-harness"
              }
            ]
          },
          {
            "slug": "research-pipeline",
            "name": "Verified research workflow",
            "summary": "A multi-agent research pack I run in Claude Code: five expert lenses, a contradiction map, then agents that check each citation.",
            "status": "In use",
            "tags": [
              "Claude Code",
              "Subagents",
              "Citation checks"
            ],
            "stats": [
              {
                "value": "4",
                "label": "briefings produced"
              },
              {
                "value": "87 / 100",
                "label": "citations checked against primary sources"
              },
              {
                "value": "9 to 11",
                "label": "agents per run"
              }
            ],
            "actions": [
              {
                "kind": "open",
                "href": "/work/research-pipeline"
              },
              {
                "kind": "private",
                "label": "No public repo (third-party pack)"
              }
            ]
          },
          {
            "slug": "blog-poster",
            "name": "blog-poster",
            "summary": "Exa search, Firecrawl scrape, source-grounded draft, one HTML post.",
            "status": "Shipped",
            "tags": [
              "Python",
              "Exa",
              "Firecrawl",
              "HTML"
            ],
            "stats": [
              {
                "value": "10",
                "label": "sources searched per topic by default"
              },
              {
                "value": "5",
                "label": "top sources scraped to full text"
              },
              {
                "value": "1",
                "label": "shareable HTML post per run"
              }
            ],
            "actions": [
              {
                "kind": "open",
                "href": "/work/blog-poster"
              },
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/blog-poster"
              }
            ]
          },
          {
            "slug": "portfolio",
            "name": "This portfolio",
            "summary": "A static Next.js site where every claim traces to a sourced line. I wrote the specs and directed the Claude Code agents that built it.",
            "status": "In production",
            "tags": [
              "Next.js",
              "TypeScript",
              "Zod",
              "Playwright",
              "axe"
            ],
            "stats": [
              {
                "value": "89",
                "label": "tests passing, Oct 21, 2026"
              },
              {
                "value": "92",
                "label": "Lighthouse mobile performance, v2"
              },
              {
                "value": "100",
                "label": "Lighthouse desktop, all four scores, v1 launch"
              }
            ],
            "actions": [
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/Portfolio"
              }
            ]
          }
        ]
      },
      {
        "id": "schoolwork",
        "heading": "Schoolwork",
        "intro": "Holberton School, 2023 to 2025: programming first, then cybersecurity. Pair and team projects are marked.",
        "cards": [
          {
            "slug": "printf",
            "name": "printf in C",
            "summary": "A custom _printf that copies the format-specifier behavior of the standard printf, with its own man page.",
            "tags": [
              "C",
              "Format specifiers",
              "Man page"
            ],
            "stats": [
              {
                "value": "Jul to Nov 2023",
                "label": "worked on, from GitHub commit dates"
              }
            ],
            "actions": [
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-printf"
              }
            ]
          },
          {
            "slug": "monty",
            "name": "Monty bytecode interpreter",
            "summary": "An interpreter for Monty bytecode files, written in C on a stack with opcodes such as push and pall.",
            "tags": [
              "C",
              "Interpreter",
              "Stack"
            ],
            "stats": [
              {
                "value": "Sep 2023",
                "label": "worked on, from GitHub commit dates"
              }
            ],
            "actions": [
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-monty"
              }
            ]
          },
          {
            "slug": "sorting-algorithms",
            "name": "Sorting algorithms",
            "summary": "Bubble, insertion, selection and quick sort in C, with the Big O notes for each. A pair project.",
            "tags": [
              "C",
              "Big O",
              "Linked lists",
              "Pair project"
            ],
            "stats": [
              {
                "value": "Sep 2023",
                "label": "worked on, from GitHub commit dates"
              }
            ],
            "actions": [
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-sorting_algorithms"
              }
            ]
          },
          {
            "slug": "shell",
            "name": "Shell scripting",
            "summary": "Bash scripts for Linux basics, init files and expansions, I/O redirection and filters, and permissions.",
            "tags": [
              "Bash",
              "Linux"
            ],
            "stats": [
              {
                "value": "Jun 2023",
                "label": "worked on, from GitHub commit dates"
              }
            ],
            "actions": [
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-shell"
              }
            ]
          },
          {
            "slug": "airbnb-clone",
            "name": "AirBnB clone: console, web and API",
            "summary": "A command console that stores objects as JSON, then Flask routes on MySQL, then a REST API under api/v1. Pair and team projects.",
            "tags": [
              "Python",
              "Flask",
              "MySQL",
              "REST API",
              "Pair project"
            ],
            "stats": [
              {
                "value": "Oct to Dec 2023",
                "label": "worked on, from GitHub commit dates"
              }
            ],
            "actions": [
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-AirBnB_clone",
                "label": "Console code"
              },
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-AirBnB_clone_v2",
                "label": "Flask web code"
              },
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-AirBnB_clone_v3",
                "label": "REST API code"
              }
            ]
          },
          {
            "slug": "web-back-end",
            "name": "Web back end",
            "summary": "Back-end exercises in JavaScript (ES6 classes, promises, data handling) and Python (async functions, type annotations, pagination, MongoDB).",
            "tags": [
              "JavaScript",
              "Python",
              "asyncio",
              "MongoDB"
            ],
            "stats": [
              {
                "value": "Jan to Feb 2024",
                "label": "worked on, from GitHub commit dates"
              }
            ],
            "actions": [
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-web_back_end"
              }
            ]
          },
          {
            "slug": "cybersecurity",
            "name": "Cybersecurity track",
            "summary": "Linux, network, Windows and web application security labs with Nmap, Wireshark, Metasploit and Burp Suite, plus reverse engineering, forensics and mobile security.",
            "tags": [
              "Ruby",
              "Python",
              "Bash",
              "Burp Suite",
              "Metasploit"
            ],
            "stats": [
              {
                "value": "Dec 2024 to Aug 2025",
                "label": "worked on, from GitHub commit dates"
              }
            ],
            "actions": [
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-cyber_security",
                "label": "Labs code"
              },
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-reverse_engineering",
                "label": "Reverse engineering code"
              },
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-0x02_forensic_methodologies",
                "label": "Forensics code"
              },
              {
                "kind": "code",
                "href": "https://github.com/Joshua7792/holbertonschool-mobile_Security",
                "label": "Mobile security code"
              }
            ]
          }
        ]
      },
      {
        "id": "labs",
        "heading": "Personal labs",
        "intro": "Side projects outside work: paper-money trading experiments and a friend's app I help plan.",
        "cards": [
          {
            "slug": "trading-lab",
            "name": "Trading lab",
            "summary": "Paper money only: a pre-registered model test, a memecoin desk in shadow mode, a 5-minute BTC bot and a six-agent desk where a risk manager can veto.",
            "status": "Paper / sandbox",
            "tags": [
              "Python",
              "Node",
              "Claude CLI",
              "Paper trading"
            ],
            "stats": [
              {
                "value": "47.3%",
                "label": "JevTrade hit rate vs 50.9% for always up"
              },
              {
                "value": "-93.9%",
                "label": "MegaTeam paper trade #1 at close"
              },
              {
                "value": "0",
                "label": "BTC bot bets so far, from 186 calls"
              }
            ],
            "actions": [
              {
                "kind": "open",
                "href": "/work/jevtrade",
                "label": "Open JevTrade"
              },
              {
                "kind": "open",
                "href": "/work/megateam",
                "label": "Open MegaTeam"
              },
              {
                "kind": "open",
                "href": "/work/btc-paper-bot",
                "label": "Open BTC bot"
              }
            ]
          },
          {
            "slug": "boketepr",
            "name": "BoketePR",
            "summary": "Collaborator: launch plan and product decisions for a friend's pothole-reporting web app in Puerto Rico. The code is not mine.",
            "status": "In progress",
            "tags": [
              "Launch planning",
              "Privacy",
              "Accessibility",
              "Next.js and Supabase"
            ],
            "stats": [
              {
                "value": "32",
                "label": "planned cards in 6 phases"
              },
              {
                "value": "3",
                "label": "product decisions logged"
              }
            ],
            "actions": [
              {
                "kind": "open",
                "href": "/work/boketepr"
              },
              {
                "kind": "private",
                "label": "No public repo"
              }
            ]
          }
        ]
      }
    ]
  },
  "caseStudies": [
    {
      "slug": "ejha-process",
      "title": "Job hazard analysis approval app",
      "status": "Prototype, in team testing",
      "oneLine": "A job hazard analysis form and its review steps, built as a tested standalone web app.",
      "coverAlt": "Typographic cover card for the job hazard analysis app; employer screens stay private",
      "period": "Oct 2026 to present",
      "role": "Owner; built with Claude Code and checked by code, TypeScript and security reviewer agents",
      "stack": "React 19; TypeScript; Vite; zod; Vitest; React Testing Library; Playwright; browser localStorage",
      "links": {
        "repo": null,
        "demo": null
      },
      "demoNote": "",
      "problem": "Job hazard analyses at the office go through a request and approval process: someone submits the form, then project and safety reviewers act on it before it is archived. I built a standalone web app for that process, so the whole flow runs in one tool and every step can be tested. It saves a draft while you work. It is a working prototype, in testing with the team.",
      "built": [
        "A pure TypeScript core with no React and no storage, so it can move to a real backend unchanged.",
        "The approval process is data: steps, actions and conditions live in one definition, and a pure state machine returns the next state plus routing-history and field-change rows.",
        "A zod form schema with separate draft and submit rules: required fields, at least one hazard row, start before end, and safe file names.",
        "A request form with hazard-risk checkboxes and a hazard grid, and a request view with actions, routing history, change log, a workflow diagram and a print view.",
        "Hardening after review: stored data is checked on load and bad records are set aside, plus an error boundary, separation of duties at every review step and safe writes across tabs.",
        "248 unit tests with 100% line coverage on the core and 5 end-to-end tests, as recorded. Reviewer agents raised 17 findings; each was fixed test-first."
      ],
      "architecture": "A pure TypeScript core holds the process definition, the workflow state machine, the zod form rules, request numbering and a list query engine. The React UI reaches it through a repository interface. In this version the repository is browser storage, so nothing runs on a server. Three roles take turns through submit, two reviews and the archive.",
      "evidence": [
        {
          "file": "cover.webp",
          "caption": "Typographic cover card. Employer screens stay private."
        },
        {
          "file": "walkthrough.webm",
          "caption": "Walkthrough on synthetic data, 25 seconds, no audio. The submitter starts a request, ticks two high-risk activities, adds one hazard row and submits. The project reviewer approves it, and the routing history shows it waiting on the safety review.",
          "label": "Walkthrough of the job hazard analysis app on synthetic data, 25 seconds, no audio"
        },
        {
          "file": "01.webp",
          "caption": "Request list on synthetic data: one submitted request at the project review step."
        },
        {
          "file": "02.webp",
          "caption": "Request form on synthetic data: two high-risk activities ticked and one hazard row added."
        },
        {
          "file": "03.webp",
          "caption": "Request view after the project review, synthetic data. The routing history shows the safety review still pending."
        }
      ],
      "results": [
        {
          "value": "248",
          "label": "unit tests, 100% line coverage on the core, as recorded"
        },
        {
          "value": "3",
          "label": "review roles: submitter, project reviewer, safety reviewer"
        },
        {
          "value": "17",
          "label": "review findings, each fixed test-first"
        }
      ],
      "next": "Finish the team test round and sort the feedback, then plan the production backend. The core was written to move there unchanged."
    },
    {
      "slug": "jacobs-reporting-platform",
      "title": "Jacobs reporting and compliance platform",
      "status": "In production",
      "oneLine": "Excel and P6 exports in, one zero-install 26-view dashboard out.",
      "coverAlt": "Command Center view of the dashboard, rendered on synthetic data",
      "period": "2026 to present",
      "role": "Self-initiated; designer and developer, with requirements from project leadership, project controls and HSE",
      "stack": "Python 3.11; openpyxl; FastAPI; pydantic; vanilla JavaScript; hand-written SVG charts; Windows batch; Node test scripts",
      "links": {
        "repo": null,
        "demo": "/demo/jacobs-platform"
      },
      "demoNote": "Synthetic data. Structure identical to production. Reporting views only; every name, date and cost is fake.",
      "problem": "The project's reporting was assembled by hand each cycle. Cost reports, Primavera P6 schedule exports and five compliance and commercial trackers lived in separate workbooks. Compliance was a periodic manual spreadsheet review. Project machines are locked down, so nothing could be installed. I built one console where every number traces to a source cell, refreshed with one click.",
      "built": [
        "A 2,409-line Python ETL in five files that turns cost, schedule, safety and quality workbooks into JSON.",
        "Content-fingerprint discovery: the ETL finds each workbook by what it contains and maps columns by header name, not position.",
        "Ported a 9,000-line React and FastAPI workforce app into the static dashboard; a 315-line script runs its FastAPI readers in-process.",
        "A zero-install front end: 1 HTML file, 6 CSS, 19 JS, hand-written SVG charts, 26 hash-routed views.",
        "Missing sheets degrade to empty sections, and absent fields show as unavailable, never zero. A test renders both P6 export shapes.",
        "Keyboard-navigable dialogs with focus return, audited against WCAG AA."
      ],
      "architecture": "Ten source workbook roles sit on the left: cost report, 6-column P6 export, milestones, five workforce trackers, safety log, quality log. They flow through three paths: the reports ETL, the safety and quality extractors, and the FastAPI readers run in-process. All write JSON, baked into JS data files. One static HTML page renders 26 views.",
      "evidence": [
        {
          "file": "cover.webp",
          "caption": "Command Center view on synthetic data."
        },
        {
          "file": "01.webp",
          "caption": "Budget and Cost view: forecast bridge, dials and category coverage, synthetic data."
        },
        {
          "file": "02.webp",
          "caption": "Schedule view: milestone waterfall and look-ahead, synthetic data."
        },
        {
          "file": "03.webp",
          "caption": "Safety Observation summary, synthetic data."
        },
        {
          "file": "04.webp",
          "caption": "Schedule view at phone width, where rows become a list."
        },
        {
          "file": "05.webp",
          "caption": "Command Center in light and dark theme."
        },
        {
          "file": "walkthrough.gif",
          "caption": "Clicking through the reporting views by hash route, synthetic data."
        }
      ],
      "results": [
        {
          "value": "26",
          "label": "hash-routed views: 6 reports, 17 workforce, 1 safety, 2 quality"
        },
        {
          "value": "2,409",
          "label": "lines of Python ETL"
        },
        {
          "value": "0",
          "label": "installs to open it: 1 HTML, 6 CSS, 19 JS files, no CDN"
        }
      ],
      "next": "Add CI to this repo, since deploys today are scripted but not tested in a pipeline."
    },
    {
      "slug": "tulip-mes",
      "title": "Tulip MES apps",
      "status": "Shipped",
      "oneLine": "Paper shop-floor records rebuilt as validated, step-driven Tulip apps.",
      "coverAlt": "Typographic cover card for the Tulip MES project; client screens stay private",
      "period": "Dec 2025 to Mar 2026",
      "role": "Application Developer and Validation Engineer, Validation Resource Group",
      "stack": "Tulip; Jira",
      "links": {
        "repo": null,
        "demo": null
      },
      "demoNote": "",
      "problem": "A medical device manufacturing client in Cayey, Puerto Rico ran shop-floor processes, inspection logs and electronic batch records on paper. The work was to replace them with digital production flows that enforce the protocol step by step.",
      "built": [
        "Designed, developed and validated Tulip apps replacing paper shop-floor processes, inspection logs and electronic batch record workflows.",
        "Integrated batch tracking, equipment data capture and protocol enforcement into digital production flows.",
        "Converted manufacturing SOPs and validation protocols into structured, step-driven apps.",
        "Built input validation, conditional logic and audit trail capture to enforce compliance and reduce documentation errors.",
        "Supported system testing, UAT and change tracking in Jira ahead of production release."
      ],
      "architecture": "An SOP or validation protocol becomes a step-driven app. Operators capture batch and equipment data step by step. Input validation and conditional logic block bad entries. Each action writes to an audit trail. System testing and UAT run before release, with changes tracked in Jira.",
      "evidence": [
        {
          "file": "cover.webp",
          "caption": "Typographic cover card. Client screens stay private."
        }
      ],
      "results": [
        {
          "value": "2",
          "label": "Tulip developer certifications, Basic and Advanced, Dec 2025"
        },
        {
          "value": "UAT",
          "label": "supported before production release"
        },
        {
          "value": "Audit trail",
          "label": "capture built into the apps"
        }
      ],
      "next": "The client and its apps stay private. With approval, I would publish a sanitized walkthrough of one step-driven app."
    },
    {
      "slug": "joshua-os",
      "title": "Joshua-OS",
      "status": "In production",
      "oneLine": "My Claude Code operating system: rules, SOP, agents and parallel worktree lanes.",
      "coverAlt": "Table of Claude Code subagents with each role and model tier",
      "period": "Aug 2026 to present",
      "role": "Designer and operator",
      "stack": "Claude Code; Markdown agents and skills; Bash; PowerShell; Python; TypeScript; GitHub Actions; gitleaks",
      "links": {
        "repo": "https://github.com/Joshua7792/agent-os-showcase",
        "demo": null
      },
      "demoNote": "",
      "problem": "I run several live projects at once: a job hazard analysis app, a reporting platform and paper-trading labs. Agents without a system produce a pile of prompts, so I needed one place that plans, builds, verifies and remembers. Plans and builds run in separate sessions. Parallel agents each get their own worktree so they never touch the same files. Every finished task is ticked in a todo the moment it is verified. Joshua-OS is that layer, in one git repo.",
      "built": [
        "Wrote the SOP every project follows: coordinate, plan, build, verify, ship, learn. Every plan names the outcome it serves.",
        "Wrote 9 global rule files: TDD with 80% coverage, pass^k for critical paths, Telegram input treated as untrusted.",
        "Built worktree.sh: each builder agent gets its own git worktree; merges refuse dirty overlaps and snapshot main to a backup ref first.",
        "Assembled and operate 66 subagents, 90 skills and 14 commands, many from plugins, each agent with its own model and tool list.",
        "Built a Claude Code mod: an /app-status pane and status line parsed from a project's todo file, with tests.",
        "Built research pipelines and knowledge tooling: a multi-agent research skill with source checks, and a command-center snapshot of every project's status."
      ],
      "architecture": "AGENTS.md and 9 rule files load into every session. The SOP runs left to right: coordinate, plan, build, verify, ship, learn. Build fans out into parallel worktree lanes, one builder agent each, merging to main behind a backup ref. Verify routes to reviewer agents. Learn writes to lessons and memory. Each project keeps one todo file.",
      "evidence": [
        {
          "file": "cover.webp",
          "caption": "Agent roster table: each subagent's role and model tier."
        },
        {
          "file": "01.webp",
          "caption": "The skill library folder list beside the worktree-lanes skill's front matter."
        },
        {
          "file": "02.webp",
          "caption": "Terminal: worktree.sh creating a lane, listing lanes, then merging one back."
        },
        {
          "file": "03.webp",
          "caption": "git log graph with merge(wt) commits from parallel lanes."
        },
        {
          "file": "04.webp",
          "caption": "Bar chart of commits per day, August to October 2026."
        },
        {
          "file": "05.webp",
          "caption": "The /app-status pane and status line, project names removed."
        },
        {
          "file": "walkthrough.gif",
          "caption": "One worktree lane from creation to merge into main, recorded in the terminal."
        }
      ],
      "results": [
        {
          "value": "190",
          "label": "commits since Aug 19, 2026"
        },
        {
          "value": "27",
          "label": "worktree-lane merges into main"
        },
        {
          "value": "66 / 90 / 14",
          "label": "agents, skills and commands operated; many from plugins"
        }
      ],
      "next": "The sanitized showcase repo is public: rules, scripts and the mod, with third-party agents and skills credited or left out. Next, a scored eval suite for the agents themselves."
    },
    {
      "slug": "jevtrade",
      "title": "JevTrade",
      "status": "Paper / sandbox",
      "oneLine": "A pre-registered test showed the model did worse than a coin flip.",
      "coverAlt": "Scorer output comparing the model's hit rate and confidence interval with two baselines",
      "period": "Oct 8 to 13, 2026, a five-day sprint",
      "role": "Owner; built with Claude Code subagents in parallel worktree lanes",
      "stack": "Python 3.12; pytest; ruff; uv; Alpaca paper API; TypeSafe Jev API; Telegram (send-only); Windows Task Scheduler",
      "links": {
        "repo": "https://github.com/Joshua7792/jev-eval-harness",
        "demo": null
      },
      "demoNote": "",
      "problem": "The project started from a third-party trading-bot blueprint. Before any strategy used a model, I wanted to measure whether a commercial typed-judgment model (Jev, by TypeSafe) calls BTC direction or regime better than trivial baselines. I fixed the pass bar in advance, sealed a holdout, and built a lab to score it. Paper account only. The answer was no.",
      "built": [
        "A stdlib-only Python lab: hourly BTC bars since 2021 with a sha256 manifest, and a backtest engine with fees and slippage.",
        "Honesty harness: last 6 months sealed, one shot per strategy, walk-forward with purge, deflated Sharpe, and an auto-logged attempt notebook.",
        "A replay scorer: 17,517 hourly snapshots anonymised to percentages, answers cached by battery hash, block bootstrap with 10,000 resamples.",
        "AST boundary tests: the lab never imports order code, and the scorer never reads the vault. Look-ahead tests guard both.",
        "1,275 tests passing; lab and scorer modules at 100% line and branch coverage, as recorded in the project todo.",
        "Code and security review agents reviewed the scoring build: 0 critical findings. Verdict on 2026-10-12: model closed for strategies."
      ],
      "architecture": "A cached market-data store feeds two packages. The lab runs strategies through walk-forward, purge and the sealed vault. The jevtest package builds anonymised snapshots, asks Jev typed questions, caches the answers, and scores them against baselines with bootstrap confidence intervals. AST-checked walls separate both from the paper-order code. Results land in an append-only notebook.",
      "evidence": [
        {
          "file": "cover.webp",
          "caption": "Direction scorer output: hit rate and 95% CI against two baselines."
        },
        {
          "file": "01.webp",
          "caption": "Pre-registration excerpt: the regime test's Brier gates, committed before scoring."
        },
        {
          "file": "02.webp",
          "caption": "Attempt notebook lines: each strategy's declared edge and deflated Sharpe."
        },
        {
          "file": "03.webp",
          "caption": "Test run summary in the terminal."
        },
        {
          "file": "walkthrough.gif",
          "caption": "Scoring a cached replay in the terminal, ending on the verdict line."
        }
      ],
      "results": [
        {
          "value": "47.3%",
          "label": "direction hit rate (95% CI 46.4-48.3) vs 50.9% for always up"
        },
        {
          "value": "0.848",
          "label": "regime Brier score vs 0.466 for the base rate; lower is better"
        },
        {
          "value": "17,005",
          "label": "scored calls, 0 errors"
        }
      ],
      "next": "Run the coin-pick test that is pre-registered and frozen but not yet run. Replace the vendor client with a model-agnostic judge interface and publish the harness."
    },
    {
      "slug": "research-pipeline",
      "title": "Verified research workflow",
      "status": "In use",
      "oneLine": "A multi-agent research pack I run in Claude Code: five expert lenses, a contradiction map, then agents that check each citation.",
      "coverAlt": "Typographic cover card for the verified research workflow",
      "period": "Sep 2026 to present",
      "role": "Operator. The method and the skill are a third-party pack; I run them and direct the agents",
      "stack": "Claude Code; general-purpose subagents; web search and fetch; HTML report template",
      "links": {
        "repo": null,
        "demo": null
      },
      "demoNote": "",
      "problem": "Since September 2026 my deep research runs through a third-party research pack in Claude Code. I did not write the method or the skill; I run it and direct its agents. One question goes to five expert agents in parallel, their disagreements get mapped, and a briefing is done only after separate agents check each citation against its primary source.",
      "built": [
        "Made it a standing rule in my operating system: deep research runs through this pattern, with Claude as the orchestrator.",
        "Each research agent gets search keys it never prints, a call budget, a real-sources-only rule and claim tags: Verified, Inferred, Vendor claim, Not found.",
        "Five agents start in one message (Practitioner, Academic, Skeptic, Economist, Historian), each returning 3 to 5 sourced points.",
        "A contradiction map follows: direct conflicts, the strongest and weakest evidence, and what every lens agrees on.",
        "4 to 6 verifier agents, one per citation cluster, mark each citation confirmed, partly confirmed, unverified or false, and the fixes go in before the briefing is final.",
        "Four briefings so far: three for mobile app planning at work and one on a personal trading topic."
      ],
      "architecture": "A scoped question fans out to five expert lenses in parallel. A contradiction map is written next, then the findings are ranked by reliability in an HTML template. Last, 4 to 6 verifier agents check the citations against primary sources, and a banner counts what was corrected or demoted. A run uses about 9 to 11 agents.",
      "evidence": [
        {
          "file": "cover.webp",
          "caption": "Typographic cover card. The briefings themselves stay internal."
        }
      ],
      "results": [
        {
          "value": "4",
          "label": "briefings produced with it"
        },
        {
          "value": "87 / 100",
          "label": "citations checked against primary sources by verifier agents"
        },
        {
          "value": "38",
          "label": "citations corrected after checking; 3 were false, all in one run"
        }
      ],
      "next": "Every check here is one agent checking another, and the pack itself warns that agreement across its five lenses is a strong hypothesis, not independent proof. A person spot-checking each briefing's citations is the missing step."
    },
    {
      "slug": "blog-poster",
      "title": "blog-poster",
      "status": "Shipped",
      "oneLine": "Exa search, Firecrawl scrape, source-grounded draft, one HTML post.",
      "coverAlt": "Rendered sample blog post produced by the pipeline",
      "period": "Jun 2026",
      "role": "Owner; built with Claude Code",
      "stack": "Python; Exa; Firecrawl; HTML",
      "links": {
        "repo": "https://github.com/Joshua7792/blog-poster",
        "demo": null
      },
      "demoNote": "",
      "problem": "I wanted blog posts about applied AI grounded in real sources and case studies, not in a model's memory. The pipeline takes a topic, finds sources, scrapes their full text, and drafts from what they say.",
      "built": [
        "A Workflows, Agents, Tools structure: Markdown workflows define the steps, small Python tools do the deterministic work.",
        "search_sources.py queries Exa for applied sources: 10 results by default, plus optional seed URLs.",
        "scrape_sources.py pulls the full text of the top 5 through Firecrawl.",
        "render_post.py turns the draft into a shareable HTML page; each run also writes a learning-log entry.",
        "API keys stay in .env, ignored by git. The public repo ships only .env.example."
      ],
      "architecture": "Topic in. Exa searches, Firecrawl scrapes the top sources, and the draft is grounded in the scraped text. Out come an HTML post and a log entry.",
      "evidence": [
        {
          "file": "cover.webp",
          "caption": "A rendered sample post from the pipeline."
        },
        {
          "file": "01.webp",
          "caption": "The workflow blueprint page from the repo's docs folder."
        },
        {
          "file": "02.webp",
          "caption": "The repo's file tree on GitHub."
        }
      ],
      "results": [
        {
          "value": "10",
          "label": "sources searched per topic by default"
        },
        {
          "value": "5",
          "label": "top sources scraped to full text"
        },
        {
          "value": "1",
          "label": "shareable HTML post per run"
        }
      ],
      "next": "Add a README and a sample-output page. Then add a check that every claim in a draft maps to a scraped source."
    },
    {
      "slug": "megateam",
      "title": "MegaTeam",
      "status": "Paper / sandbox",
      "oneLine": "Code scans new tokens, Jev judges the uncertain ones, code decides. Shadow only.",
      "coverAlt": "Funnel diagram from the MegaTeam README, from token scan to pick",
      "period": "Oct 2026 to present",
      "role": "Owner; built with Claude Code subagents in parallel worktree lanes",
      "stack": "Python 3.11; FastAPI; pydantic; SQLite; TypeSafe Jev API; Telegram Bot API; Windows Task Scheduler",
      "links": {
        "repo": null,
        "demo": null
      },
      "demoNote": "",
      "problem": "A third-party guide described a memecoin desk run by AI judges. I wanted to see what it would do with real new listings before any money went in, so the desk runs in shadow mode. It scans, judges and logs what it would buy, and a paper ledger scores each would-be trade. Its first paper trade lost 93.9%. The ledger recorded the loss, which is its job.",
      "built": [
        "A funnel across three chains: new pools from GeckoTerminal, free filters, dossiers, a Jev judge, then a pick made in code.",
        "The judge runs as its own loopback FastAPI service, holding the only API key, behind a constant-time shared secret.",
        "Shadow mode enforced in code: any other mode refuses to start, and no order path exists. An empty STOP file kills it.",
        "A paper ledger with fees, 1% slippage and a 6% Kelly cap. Its own Telegram bot sends alerts and a daily summary.",
        "Runs under Windows Task Scheduler: a scan every 15 minutes, a risk check every 5. 646 tests, as recorded.",
        "Related work: Trading Desk, six read-only Claude Code subagents where a risk manager holds a veto and a human decides."
      ],
      "architecture": "New listings flow left to right: collect, free cut, trade cut, dossier, Jev judge, soft cut, pick. Code fetches and decides; the model only judges the uncertain step. Picks go to a shadow log and a paper ledger, then to Telegram.",
      "evidence": [
        {
          "file": "cover.webp",
          "caption": "The funnel table from the project README."
        },
        {
          "file": "01.webp",
          "caption": "One scan-cycle log line: tokens seen, benched, judged, no order."
        },
        {
          "file": "02.webp",
          "caption": "A desk alert in Telegram, cropped to ticker and percent."
        },
        {
          "file": "03.webp",
          "caption": "Task Scheduler window showing the shadow job."
        }
      ],
      "results": [
        {
          "value": "59",
          "label": "shadow scan cycles, 325 Jev calls, 1 would-be order"
        },
        {
          "value": "-93.9%",
          "label": "paper trade #1, closed by the volume-decay rule"
        },
        {
          "value": "646",
          "label": "tests, ruff clean, as recorded in the project todo"
        }
      ],
      "next": "Finish the shadow week. Then judge it against the bar fixed in advance: at least 10 closed paper trades and positive net return after fees."
    },
    {
      "slug": "btc-paper-bot",
      "title": "BTC 5-minute paper bot",
      "status": "Paper / sandbox",
      "oneLine": "Claude calls BTC up or down every 5 minutes; code decides the fake bet.",
      "coverAlt": "Terminal runner window printing one line per 5-minute cycle",
      "period": "Oct 2026 to present",
      "role": "Owner; built with Claude Code",
      "stack": "Node 22; ES modules; node --test; Claude CLI; Binance public API; CSV and JSONL",
      "links": {
        "repo": null,
        "demo": null
      },
      "demoNote": "",
      "problem": "A trading guide claimed large profits from a 5-minute BTC bot. My audit of that bot found +$97.9k, not the claimed +$279k, and it bought both sides. So I tested whether Claude can call 5-minute BTC moves. Every call is logged. Bets happen only when rules in code allow, at a fake $5 stake.",
      "built": [
        "A Node 22 runner with no runtime dependencies: every 5 minutes it fetches BTC from Binance and asks the Claude CLI.",
        "Claude runs as a child process with no shell and a cleaned environment. Invalid JSON throws instead of guessing.",
        "The bet rule lives in code: confidence 7 or higher, last 5-minute move 0.3% or less, no open bet.",
        "No wallet or order code, guarded by a test. A STOP-file kill switch, a single-instance lock, an append-only ledger.",
        "A review file reports win rate, the 51.75% after-fee break-even, and a binomial p-value with a luck warning."
      ],
      "architecture": "Every 5 minutes the runner checks the kill switch, settles finished rounds and fetches 15 minutes of BTC. Then it asks Claude and applies the bet rule in code. Last, it appends to the ledger and rebuilds the CSV sheet and review.",
      "evidence": [
        {
          "file": "cover.webp",
          "caption": "The runner window, one line per 5-minute cycle."
        },
        {
          "file": "01.webp",
          "caption": "The review file, including its \"Honesty about luck\" section."
        },
        {
          "file": "02.webp",
          "caption": "Test run summary and the header of the safety test."
        }
      ],
      "results": [
        {
          "value": "186",
          "label": "Claude calls logged"
        },
        {
          "value": "0",
          "label": "bets so far: 180 calls fell below confidence 7"
        },
        {
          "value": "218",
          "label": "tests, 97.75% line coverage, as recorded in the project todo"
        }
      ],
      "next": "Keep it running to 100 settled bets, when the review gives its first verdict. No win rate exists until then."
    },
    {
      "slug": "boketepr",
      "title": "BoketePR launch plan",
      "status": "In progress",
      "oneLine": "Collaborator on a friend's pothole-reporting web app in Puerto Rico: the launch plan and product decisions. The code is not mine.",
      "coverAlt": "Typographic cover card for the BoketePR launch plan",
      "period": "Oct 2026",
      "role": "Collaborator: launch plan and product decisions",
      "stack": "Next.js; React; TypeScript; Supabase Postgres with PostGIS; OpenAI; Google Maps",
      "links": {
        "repo": null,
        "demo": null
      },
      "demoNote": "",
      "problem": "BoketePR is a free web app for reporting potholes in Puerto Rico. A resident uploads a photo and a location, AI scores the severity from 1.0 to 10.0, and everyone sees the reports on a public map. A friend runs it. I joined to get it ready for a public launch.",
      "built": [
        "Wrote a launch plan in phases: baseline, security and data integrity, privacy and legal pages, accessibility, and monitoring with CI, plus a phase that turns the work into a reusable skill. 32 cards, each with acceptance evidence.",
        "Wrote the agent guide and the product brief the AI agents work from, and a lessons log.",
        "Audited the production build: the backend host did not resolve because the database project was paused. I resumed it and confirmed that sign-in and public reads answered HTTP 200.",
        "Logged three product decisions: accounts are for ages 21 and over, deleting an account deletes its reports and photos, and fixed reports are removed 30 days after the fix.",
        "Caught that an earlier audit had read a local branch 27 commits behind the remote, and wrote the lesson down."
      ],
      "architecture": "The product, which is not my code: a Next.js App Router app on Vercel, with sign-in, data and photo storage on Supabase Postgres with PostGIS. Each photo goes to an OpenAI model with a strict JSON schema and is checked again with Zod; a report is saved even when scoring fails. A public map shows severity pins and nearby reports.",
      "evidence": [
        {
          "file": "cover.webp",
          "caption": "Typographic cover card. The app and its data belong to its operator."
        }
      ],
      "results": [
        {
          "value": "32",
          "label": "planned cards across 6 phases"
        },
        {
          "value": "3",
          "label": "product decisions logged: 21 and over, account erasure, 30-day removal"
        },
        {
          "value": "200",
          "label": "HTTP status for sign-in and public reads after I resumed the paused backend"
        }
      ],
      "next": "Phase 0 is the only phase approved so far, and no card is done yet. Write flows and row-level security still need checking before a public launch."
    }
  ],
  "experience": {
    "heading": "Experience",
    "entries": [
      {
        "company": "Jacobs, Life Sciences Americas",
        "role": "HSE & Admin · AI Developer & Automation · IT",
        "period": "Apr 2026 to present",
        "location": "Guaynabo, Puerto Rico",
        "bullets": [
          "Handle HSE and admin work for a large capital construction program: certifications, inductions, job hazard analyses and prequalification.",
          "Designed and built the project's reporting and compliance platform, which the team adopted as its working reporting.",
          "Own the office's technology: I build its dashboards, reports, workflows and apps from requirements gathered with project leadership, project controls and HSE, and handle IT support."
        ]
      },
      {
        "company": "Validation Resource Group",
        "role": "Application Developer and Validation Engineer",
        "period": "Dec 2025 to Mar 2026",
        "location": "Cayey, Puerto Rico (medical device manufacturing client)",
        "bullets": [
          "Designed, developed and validated Tulip MES apps replacing paper shop-floor processes and electronic batch record workflows.",
          "Built input validation, conditional logic and audit trail capture to enforce compliance.",
          "Supported system testing, UAT and change tracking in Jira ahead of production release."
        ]
      },
      {
        "company": "Alpine Health Technology",
        "role": "Back End Developer I",
        "period": "Jun 2025 to Aug 2025",
        "location": "Guaynabo, Puerto Rico",
        "bullets": [
          "Developed and optimized SQL queries across health plan applications.",
          "Configured secure data storage and backups to meet HIPAA requirements.",
          "Supported deployment automation and version control through CI/CD in Azure DevOps."
        ]
      },
      {
        "company": "Granicus",
        "role": "Software Engineer",
        "period": "May 2024 to Dec 2024",
        "location": "San Juan, Puerto Rico",
        "bullets": [
          "Built and maintained full stack web apps across .NET and Java back ends for public sector case management.",
          "Implemented CI/CD pipelines in Azure DevOps and GitHub Actions for ASP.NET applications.",
          "Wrote technical documentation, user guides and API documentation."
        ]
      },
      {
        "company": "Granicus",
        "role": "Software Engineer Intern",
        "period": "Oct 2023 to Apr 2024",
        "location": "San Juan, Puerto Rico",
        "bullets": [
          "Supported full stack application maintenance in C#, SQL and JavaScript.",
          "Improved CI/CD deployment quality through code review and automated testing."
        ]
      }
    ]
  },
  "education": {
    "heading": "Education",
    "entries": [
      {
        "school": "Peru State College",
        "credential": "Bachelor of Science, triple major in Computer Information Systems, Accounting, and Business Administration",
        "period": "2017 to 2022",
        "line": ""
      },
      {
        "school": "Holberton Coding School, San Juan, Puerto Rico",
        "credential": "Foundations of Programming certificate",
        "period": "Jun 2023 to Feb 2024",
        "line": "Capstone: HealHub, a health management web app built with Node.js, Python, Django, PostgreSQL and AWS."
      },
      {
        "school": "Holberton Coding School, San Juan, Puerto Rico",
        "credential": "Cybersecurity certificate",
        "period": "Dec 2024 to Aug 2025",
        "line": ""
      }
    ]
  },
  "certifications": {
    "heading": "Certifications",
    "items": [
      "Microsoft Certified: Azure Developer Associate (AZ-204), June 2024",
      "Tulip Advanced Developer Certification, Dec 2025",
      "Tulip Basic Developer Certification, Dec 2025"
    ]
  },
  "cta": {
    "heading": "The resume has the rest.",
    "body": "Roles, dates, certifications and contact details are in the PDF.",
    "buttonLabel": "Download Resume"
  },
  "footer": {
    "line": "© 2026 Joshua Santiago, built with Next.js",
    "links": [
      {
        "label": "GitHub",
        "href": "https://github.com/Joshua7792"
      },
      {
        "label": "LinkedIn",
        "href": "https://www.linkedin.com/in/joshua-santiago00"
      },
      {
        "label": "Resume",
        "href": "/resume/joshua-santiago-resume.pdf"
      }
    ]
  }
}
);
