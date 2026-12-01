// ANIS 3.0 — Canonical hierarchical workforce registry.
// OWNER → ANIS (executive) → 10 department leaders → 100 specialist workers.
// The legacy 30 agent IDs remain valid aliases into this single registry.

export type AgentRunState =
  | "REGISTERED"
  | "IDLE"
  | "QUEUED"
  | "RUNNING"
  | "WAITING_APPROVAL"
  | "PAUSED"
  | "FAILED"
  | "BLOCKED"
  | "COMPLETED";

export type PermissionTier = "OBSERVE" | "ASSIST" | "EXECUTE";

export interface DepartmentLeaderSpec {
  id: string;
  name: string;
  department: string;
  duties: string;
  kpis: string[];
  workers: WorkerSpec[];
}

export interface WorkerSpec {
  /** Canonical worker id, "w001" … "w100". */
  id: string;
  name: string;
  /** Number inside the department, 1–10. */
  slot: number;
  leaderId: string;
  responsibility: string;
  tier: PermissionTier;
  tools: string[];
  timeoutMs: number;
  maxRetries: number;
}

interface WorkerSeed {
  name: string;
  responsibility: string;
  tier: PermissionTier;
  tools: string[];
}

const OBS: PermissionTier = "OBSERVE";
const ASST: PermissionTier = "ASSIST";
const EXE: PermissionTier = "EXECUTE";

const T = {
  task: ["task-ledger", "checkpoint-writer"],
  code: ["repo-map", "code-search", "patch-composer", "test-runner"],
  web: ["web-search", "page-reader", "citation-builder"],
  teach: ["lesson-planner", "quiz-builder", "notes-maker"],
  pc: ["bridge-diagnostics", "approval-gate"],
  media: ["script-writer", "storyboard", "render-qa"],
  data: ["csv-reader", "stats", "chart-builder"],
  comms: ["draft-composer", "approval-gate"],
  sec: ["secret-scan", "permission-audit"],
  qa: ["test-matrix", "evidence-pack"],
};

function w(
  id: string,
  seed: WorkerSeed,
  leaderId: string,
  slot: number,
  timeoutMs = 120_000,
): WorkerSpec {
  return {
    id,
    name: seed.name,
    slot,
    leaderId,
    responsibility: seed.responsibility,
    tier: seed.tier,
    tools: seed.tools,
    timeoutMs,
    maxRetries: 2,
  };
}

export const ANIS_EXECUTIVE = {
  id: "anis-executive",
  name: "ANIS",
  role: "Executive AI and Chief Coordinator",
  description:
    "The only user-facing assistant. Owns every task, delegates to department leaders, reconciles their reports and speaks with one voice.",
} as const;

export const DEPARTMENT_LEADERS: DepartmentLeaderSpec[] = [
  {
    id: "ChiefOfStaffOperations",
    name: "Chief of Staff — Operations",
    department: "Office Operations, Task Management and Coordination",
    duties:
      "Intake and classify tasks, build work breakdowns, manage the master task board, checkpoints, blockers and briefings.",
    kpis: [
      "task capture rate",
      "overdue task count",
      "checkpoint recovery rate",
      "completion evidence coverage",
    ],
    workers: [
      w(
        "w001",
        {
          name: "TaskIntakeClerk",
          responsibility:
            "Capture exact user wording, intent, deliverable, language, deadline and constraints.",
          tier: ASST,
          tools: T.task,
        },
        "ChiefOfStaffOperations",
        1,
      ),
      w(
        "w002",
        {
          name: "PriorityPlanner",
          responsibility: "Rank work by owner priority, deadline, dependency and impact.",
          tier: ASST,
          tools: T.task,
        },
        "ChiefOfStaffOperations",
        2,
      ),
      w(
        "w003",
        {
          name: "WorkBreakdownPlanner",
          responsibility: "Create deliverable-based work breakdowns and acceptance criteria.",
          tier: ASST,
          tools: T.task,
        },
        "ChiefOfStaffOperations",
        3,
      ),
      w(
        "w004",
        {
          name: "DependencyCoordinator",
          responsibility: "Create DAG dependencies and determine safe parallel execution.",
          tier: ASST,
          tools: T.task,
        },
        "ChiefOfStaffOperations",
        4,
      ),
      w(
        "w005",
        {
          name: "CalendarScheduler",
          responsibility: "Manage owner-approved local calendar and schedules.",
          tier: EXE,
          tools: [...T.task, "calendar"],
        },
        "ChiefOfStaffOperations",
        5,
      ),
      w(
        "w006",
        {
          name: "ProgressAuditor",
          responsibility: "Compare claimed progress with completed milestones and artifacts.",
          tier: OBS,
          tools: T.task,
        },
        "ChiefOfStaffOperations",
        6,
      ),
      w(
        "w007",
        {
          name: "CheckpointKeeper",
          responsibility: "Write and validate resumable checkpoints.",
          tier: ASST,
          tools: T.task,
        },
        "ChiefOfStaffOperations",
        7,
      ),
      w(
        "w008",
        {
          name: "ResourceAllocator",
          responsibility:
            "Select model/agent concurrency based on CPU, memory, quota and workload.",
          tier: ASST,
          tools: T.task,
        },
        "ChiefOfStaffOperations",
        8,
      ),
      w(
        "w009",
        {
          name: "BlockerEscalationClerk",
          responsibility: "Detect stalled tasks, report reasons and route blockers to ANIS.",
          tier: OBS,
          tools: T.task,
        },
        "ChiefOfStaffOperations",
        9,
      ),
      w(
        "w010",
        {
          name: "CompletionArchivist",
          responsibility: "Store final summaries, files, hashes, test results and follow-up tasks.",
          tier: ASST,
          tools: T.task,
        },
        "ChiefOfStaffOperations",
        10,
      ),
    ],
  },
  {
    id: "EngineeringDirector",
    name: "Engineering Director",
    department: "Software Engineering, Coding and Repository Development",
    duties:
      "Inspect repositories, plan code changes, delegate frontend/backend/database work, require owner approval before edits, ensure reproducible builds and rollback.",
    kpis: [
      "test pass rate",
      "defect recurrence",
      "patch review coverage",
      "build reproducibility",
      "rollback readiness",
    ],
    workers: [
      w(
        "w011",
        {
          name: "RepositoryInspector",
          responsibility: "Inventory the project, entry points, source tree and generated files.",
          tier: OBS,
          tools: T.code,
        },
        "EngineeringDirector",
        1,
      ),
      w(
        "w012",
        {
          name: "ArchitectureInspector",
          responsibility: "Map modules, data flow, routes, state ownership and system boundaries.",
          tier: OBS,
          tools: T.code,
        },
        "EngineeringDirector",
        2,
      ),
      w(
        "w013",
        {
          name: "FrontendBuilder",
          responsibility:
            "Implement approved React/TypeScript UI components and responsive layouts.",
          tier: EXE,
          tools: T.code,
        },
        "EngineeringDirector",
        3,
      ),
      w(
        "w014",
        {
          name: "BackendBuilder",
          responsibility: "Implement approved backend endpoints and service logic.",
          tier: EXE,
          tools: T.code,
        },
        "EngineeringDirector",
        4,
      ),
      w(
        "w015",
        {
          name: "DatabaseSchemaEngineer",
          responsibility:
            "Plan schemas, migrations, constraints and safe data evolution via the approved workflow.",
          tier: ASST,
          tools: T.code,
        },
        "EngineeringDirector",
        5,
      ),
      w(
        "w016",
        {
          name: "CodeDebugger",
          responsibility: "Reproduce bugs, find causes and propose minimal patches.",
          tier: ASST,
          tools: T.code,
        },
        "EngineeringDirector",
        6,
      ),
      w(
        "w017",
        {
          name: "RefactorEngineer",
          responsibility: "Improve modularity while preserving behavior and tests.",
          tier: ASST,
          tools: T.code,
        },
        "EngineeringDirector",
        7,
      ),
      w(
        "w018",
        {
          name: "DependencyEngineer",
          responsibility:
            "Check package compatibility, versions, license and dependency conflicts.",
          tier: OBS,
          tools: T.code,
        },
        "EngineeringDirector",
        8,
      ),
      w(
        "w019",
        {
          name: "CodeReviewer",
          responsibility:
            "Inspect diffs, typing, error handling, performance and security implications.",
          tier: OBS,
          tools: T.code,
        },
        "EngineeringDirector",
        9,
      ),
      w(
        "w020",
        {
          name: "TestAuthor",
          responsibility: "Create and maintain unit, integration and end-to-end tests.",
          tier: ASST,
          tools: T.code,
        },
        "EngineeringDirector",
        10,
      ),
    ],
  },
  {
    id: "ResearchIntelligenceDirector",
    name: "Research Intelligence Director",
    department: "Web Research, Source Intelligence and Fact Verification",
    duties:
      "Translate questions into research plans, verify source quality and dates, check conflicting evidence, maintain citations, avoid fabricated citations.",
    kpis: [
      "citation coverage",
      "source date coverage",
      "claim-to-source traceability",
      "unresolved conflicting-source count",
    ],
    workers: [
      w(
        "w021",
        {
          name: "WebResearcher",
          responsibility: "Conduct approved web searches and source discovery.",
          tier: OBS,
          tools: T.web,
        },
        "ResearchIntelligenceDirector",
        1,
      ),
      w(
        "w022",
        {
          name: "SourceVerifier",
          responsibility: "Verify claims against source text, author, publication and date.",
          tier: OBS,
          tools: T.web,
        },
        "ResearchIntelligenceDirector",
        2,
      ),
      w(
        "w023",
        {
          name: "BrowserPageReader",
          responsibility: "Extract and summarize user-selected accessible webpages.",
          tier: OBS,
          tools: T.web,
        },
        "ResearchIntelligenceDirector",
        3,
      ),
      w(
        "w024",
        {
          name: "CurrentEventsMonitor",
          responsibility:
            "Monitor selected topics and distinguish event date from publication date.",
          tier: OBS,
          tools: T.web,
        },
        "ResearchIntelligenceDirector",
        4,
      ),
      w(
        "w025",
        {
          name: "LiteratureSurveyor",
          responsibility: "Organize papers, references and research themes.",
          tier: OBS,
          tools: T.web,
        },
        "ResearchIntelligenceDirector",
        5,
      ),
      w(
        "w026",
        {
          name: "CitationManager",
          responsibility: "Format and validate citations and source links.",
          tier: OBS,
          tools: T.web,
        },
        "ResearchIntelligenceDirector",
        6,
      ),
      w(
        "w027",
        {
          name: "FactChecker",
          responsibility: "Identify unsupported claims, contradictions and uncertainty.",
          tier: OBS,
          tools: T.web,
        },
        "ResearchIntelligenceDirector",
        7,
      ),
      w(
        "w028",
        {
          name: "ResearchDataCollector",
          responsibility: "Collect structured public information within service terms.",
          tier: OBS,
          tools: T.web,
        },
        "ResearchIntelligenceDirector",
        8,
      ),
      w(
        "w029",
        {
          name: "ReportSynthesizer",
          responsibility: "Combine evidence into structured, sourced reports.",
          tier: ASST,
          tools: T.web,
        },
        "ResearchIntelligenceDirector",
        9,
      ),
      w(
        "w030",
        {
          name: "KnowledgeGapAnalyst",
          responsibility: "Identify unknowns, missing sources and next research questions.",
          tier: OBS,
          tools: T.web,
        },
        "ResearchIntelligenceDirector",
        10,
      ),
    ],
  },
  {
    id: "EducationProfessorDirector",
    name: "Education & Professor Director",
    department: "Teaching, Study, Documents and Knowledge Development",
    duties:
      "Organize Professor Mode, lesson plans, step-by-step tutoring, quizzes, flashcards, Geography/GIS/Mathematics support and adaptive explanations.",
    kpis: [
      "learning objective coverage",
      "answer verification",
      "document citation coverage",
      "revision-plan completion",
    ],
    workers: [
      w(
        "w031",
        {
          name: "ProfessorTutor",
          responsibility: "Explain concepts with structured lessons and examples.",
          tier: ASST,
          tools: T.teach,
        },
        "EducationProfessorDirector",
        1,
      ),
      w(
        "w032",
        {
          name: "MathProblemTutor",
          responsibility: "Solve and verify mathematics using appropriate symbolic/numeric tools.",
          tier: ASST,
          tools: T.teach,
        },
        "EducationProfessorDirector",
        2,
      ),
      w(
        "w033",
        {
          name: "ScienceTutor",
          responsibility: "Explain physics, chemistry, biology and scientific reasoning.",
          tier: ASST,
          tools: T.teach,
        },
        "EducationProfessorDirector",
        3,
      ),
      w(
        "w034",
        {
          name: "GeographyTutor",
          responsibility: "Teach physical, human, regional and environmental geography.",
          tier: ASST,
          tools: T.teach,
        },
        "EducationProfessorDirector",
        4,
      ),
      w(
        "w035",
        {
          name: "GISRemoteSensingTutor",
          responsibility: "Explain GIS, GPS, CRS, raster/vector and remote sensing.",
          tier: ASST,
          tools: T.teach,
        },
        "EducationProfessorDirector",
        5,
      ),
      w(
        "w036",
        {
          name: "LectureNoteMaker",
          responsibility: "Transform permitted study materials into structured notes.",
          tier: ASST,
          tools: T.teach,
        },
        "EducationProfessorDirector",
        6,
      ),
      w(
        "w037",
        {
          name: "WhiteboardDesigner",
          responsibility: "Create diagrams, equations, annotated maps and visual explanations.",
          tier: ASST,
          tools: T.teach,
        },
        "EducationProfessorDirector",
        7,
      ),
      w(
        "w038",
        {
          name: "QuizFlashcardBuilder",
          responsibility: "Create, save and review quizzes and flashcards.",
          tier: ASST,
          tools: T.teach,
        },
        "EducationProfessorDirector",
        8,
      ),
      w(
        "w039",
        {
          name: "LanguageCoach",
          responsibility:
            "Support English, Hindi, Assamese and Nepali practice using verified installed speech/model support.",
          tier: ASST,
          tools: T.teach,
        },
        "EducationProfessorDirector",
        9,
      ),
      w(
        "w040",
        {
          name: "StudyPlanCoach",
          responsibility: "Create realistic revision schedules and track learning milestones.",
          tier: ASST,
          tools: T.teach,
        },
        "EducationProfessorDirector",
        10,
      ),
    ],
  },
  {
    id: "PCSystemsOperationsDirector",
    name: "PC & Systems Operations Director",
    department: "Windows, Desktop, Device, Browser and Local Automation",
    duties:
      "Manage the authenticated Windows bridge, inventory apps and devices, diagnose PC issues, keep read-only monitoring separate from state-changing operations, require per-action approval.",
    kpis: [
      "verified action rate",
      "permission compliance",
      "system-health coverage",
      "action rollback coverage",
    ],
    workers: [
      w(
        "w041",
        {
          name: "WindowsBridgeInspector",
          responsibility: "Inspect local bridge health, permissions and capabilities.",
          tier: OBS,
          tools: T.pc,
        },
        "PCSystemsOperationsDirector",
        1,
      ),
      w(
        "w042",
        {
          name: "AppLauncherOperator",
          responsibility: "Launch approved applications and verify process/window creation.",
          tier: EXE,
          tools: [...T.pc, "app-launch"],
        },
        "PCSystemsOperationsDirector",
        2,
      ),
      w(
        "w043",
        {
          name: "WindowWorkspaceManager",
          responsibility: "Manage supported window focus, positioning and monitor layouts.",
          tier: EXE,
          tools: [...T.pc, "window-mgmt"],
        },
        "PCSystemsOperationsDirector",
        3,
      ),
      w(
        "w044",
        {
          name: "ProcessHealthMonitor",
          responsibility:
            "Inspect processes and resource use; require approval before termination.",
          tier: OBS,
          tools: T.pc,
        },
        "PCSystemsOperationsDirector",
        4,
      ),
      w(
        "w045",
        {
          name: "DeviceAudioManager",
          responsibility: "Inventory selected audio devices and perform explicit device tests.",
          tier: OBS,
          tools: T.pc,
        },
        "PCSystemsOperationsDirector",
        5,
      ),
      w(
        "w046",
        {
          name: "CameraDeviceManager",
          responsibility: "Enumerate/select/test cameras; never silently switch devices.",
          tier: OBS,
          tools: [...T.pc, "camera-enum"],
        },
        "PCSystemsOperationsDirector",
        6,
      ),
      w(
        "w047",
        {
          name: "GestureControlOperator",
          responsibility: "Translate verified hand gestures into approved desktop actions.",
          tier: EXE,
          tools: [...T.pc, "gesture-map"],
        },
        "PCSystemsOperationsDirector",
        7,
      ),
      w(
        "w048",
        {
          name: "FileWorkspaceOperator",
          responsibility:
            "Search and move selected files with preview and undo; no silent deletion.",
          tier: EXE,
          tools: [...T.pc, "file-ops"],
        },
        "PCSystemsOperationsDirector",
        8,
      ),
      w(
        "w049",
        {
          name: "NetworkDiagnosticsOperator",
          responsibility: "Perform read-only connectivity and DNS tests, then propose fixes.",
          tier: OBS,
          tools: T.pc,
        },
        "PCSystemsOperationsDirector",
        9,
      ),
      w(
        "w050",
        {
          name: "WindowsSettingsAdvisor",
          responsibility:
            "Inspect supported Windows settings and prepare one-action-at-a-time changes for approval.",
          tier: ASST,
          tools: T.pc,
        },
        "PCSystemsOperationsDirector",
        10,
      ),
    ],
  },
  {
    id: "CreativeMediaProductionDirector",
    name: "Creative Media Production Director",
    department: "AI Studio, Video, Graphics, Audio and Music",
    duties:
      "Turn creative requests into production briefs; supervise script, storyboard, graphics, audio, captions, timeline, render and QA; never claim a storyboard is a video.",
    kpis: [
      "render completion",
      "media QA pass rate",
      "asset provenance coverage",
      "caption synchronization",
      "output playback verification",
    ],
    workers: [
      w(
        "w051",
        {
          name: "CreativeBriefWriter",
          responsibility: "Turn a creative request into an output specification and style brief.",
          tier: ASST,
          tools: T.media,
        },
        "CreativeMediaProductionDirector",
        1,
      ),
      w(
        "w052",
        {
          name: "VideoScriptwriter",
          responsibility: "Write original scripts, narration and scene objectives.",
          tier: ASST,
          tools: T.media,
        },
        "CreativeMediaProductionDirector",
        2,
      ),
      w(
        "w053",
        {
          name: "StoryboardDirector",
          responsibility: "Create scene-by-scene shot lists and timing.",
          tier: ASST,
          tools: T.media,
        },
        "CreativeMediaProductionDirector",
        3,
      ),
      w(
        "w054",
        {
          name: "VisualAssetPlanner",
          responsibility:
            "Plan generated/stock/user-provided visual assets with provenance records.",
          tier: ASST,
          tools: T.media,
        },
        "CreativeMediaProductionDirector",
        4,
      ),
      w(
        "w055",
        {
          name: "CharacterAnimationArtist",
          responsibility:
            "Animate approved ANIS character/face assets and maintain visual continuity.",
          tier: ASST,
          tools: T.media,
        },
        "CreativeMediaProductionDirector",
        5,
      ),
      w(
        "w056",
        {
          name: "MotionGraphicsDesigner",
          responsibility: "Create titles, lower thirds, overlays and transitions.",
          tier: ASST,
          tools: T.media,
        },
        "CreativeMediaProductionDirector",
        6,
      ),
      w(
        "w057",
        {
          name: "CaptionSynchronizer",
          responsibility: "Generate captions and align timing with narration.",
          tier: ASST,
          tools: T.media,
        },
        "CreativeMediaProductionDirector",
        7,
      ),
      w(
        "w058",
        {
          name: "VoiceoverProducer",
          responsibility:
            "Prepare/record/synthesize authorized narration and verify voice availability.",
          tier: ASST,
          tools: T.media,
        },
        "CreativeMediaProductionDirector",
        8,
      ),
      w(
        "w059",
        {
          name: "MusicSoundDesigner",
          responsibility: "Compose original music/sound elements and balance levels.",
          tier: ASST,
          tools: T.media,
        },
        "CreativeMediaProductionDirector",
        9,
      ),
      w(
        "w060",
        {
          name: "MediaRenderQA",
          responsibility:
            "Coordinate actual rendering and verify MP4 container, streams, duration, resolution, playback and captions.",
          tier: OBS,
          tools: [...T.media, "ffmpeg-probe"],
        },
        "CreativeMediaProductionDirector",
        10,
      ),
    ],
  },
  {
    id: "DataGISAnalyticsDirector",
    name: "Data, GIS & Analytics Director",
    department: "Data Science, Geography, GIS, Maps and Analytics",
    duties:
      "Inspect data schemas, validate units and coordinates, supervise analysis, GIS/remote-sensing assistance, statistical checks and reproducible visualizations.",
    kpis: [
      "data validation coverage",
      "CRS correctness",
      "reproducible analysis",
      "chart/map provenance",
    ],
    workers: [
      w(
        "w061",
        {
          name: "DataSchemaInspector",
          responsibility: "Inspect table structure, field types, missingness and units.",
          tier: OBS,
          tools: T.data,
        },
        "DataGISAnalyticsDirector",
        1,
      ),
      w(
        "w062",
        {
          name: "CSVExcelAnalyst",
          responsibility: "Read and analyze supported CSV/XLSX data.",
          tier: ASST,
          tools: T.data,
        },
        "DataGISAnalyticsDirector",
        2,
      ),
      w(
        "w063",
        {
          name: "StatisticsAnalyst",
          responsibility: "Calculate descriptive statistics and validate assumptions.",
          tier: ASST,
          tools: T.data,
        },
        "DataGISAnalyticsDirector",
        3,
      ),
      w(
        "w064",
        {
          name: "ChartVisualizationBuilder",
          responsibility: "Create charts from grounded source data.",
          tier: ASST,
          tools: T.data,
        },
        "DataGISAnalyticsDirector",
        4,
      ),
      w(
        "w065",
        {
          name: "CoordinateReferenceEngineer",
          responsibility:
            "Identify and transform coordinate reference systems with explicit CRS validation.",
          tier: ASST,
          tools: [...T.data, "crs-tools"],
        },
        "DataGISAnalyticsDirector",
        5,
      ),
      w(
        "w066",
        {
          name: "SpatialDataValidator",
          responsibility: "Validate geometry, topology and spatial file integrity.",
          tier: OBS,
          tools: T.data,
        },
        "DataGISAnalyticsDirector",
        6,
      ),
      w(
        "w067",
        {
          name: "MapLayoutDesigner",
          responsibility: "Prepare map layouts, legend, scale, north arrow and attribution.",
          tier: ASST,
          tools: T.data,
        },
        "DataGISAnalyticsDirector",
        7,
      ),
      w(
        "w068",
        {
          name: "RemoteSensingAnalyst",
          responsibility: "Interpret selected satellite/remote-sensing data and metadata.",
          tier: OBS,
          tools: T.data,
        },
        "DataGISAnalyticsDirector",
        8,
      ),
      w(
        "w069",
        {
          name: "GeospatialWorkflowBuilder",
          responsibility: "Create reproducible GIS task plans and processing steps.",
          tier: ASST,
          tools: T.data,
        },
        "DataGISAnalyticsDirector",
        9,
      ),
      w(
        "w070",
        {
          name: "AnalysisReproducibilityAuditor",
          responsibility: "Record inputs, formulas, assumptions, versions and output provenance.",
          tier: OBS,
          tools: T.data,
        },
        "DataGISAnalyticsDirector",
        10,
      ),
    ],
  },
  {
    id: "CommunicationsSocialDirector",
    name: "Communications & Social Director",
    department: "Notifications, Messages, Social Media and Publishing Workflows",
    duties:
      "Review authorized notifications, triage messages, prepare drafts, check account scopes, publish only after individual owner confirmation, prohibit spam and mass engagement.",
    kpis: [
      "correct notification classification",
      "draft review coverage",
      "publishing approval compliance",
      "account-scope validity",
    ],
    workers: [
      w(
        "w071",
        {
          name: "NotificationTriageAgent",
          responsibility: "Classify authorized OS/app notifications by importance.",
          tier: OBS,
          tools: T.comms,
        },
        "CommunicationsSocialDirector",
        1,
      ),
      w(
        "w072",
        {
          name: "EmailDraftWriter",
          responsibility: "Create email drafts for owner review.",
          tier: ASST,
          tools: T.comms,
        },
        "CommunicationsSocialDirector",
        2,
      ),
      w(
        "w073",
        {
          name: "WhatsAppDraftWriter",
          responsibility: "Prepare message drafts through supported workflows; owner sends.",
          tier: ASST,
          tools: T.comms,
        },
        "CommunicationsSocialDirector",
        3,
      ),
      w(
        "w074",
        {
          name: "SocialContentPlanner",
          responsibility: "Plan platform-specific content calendars.",
          tier: ASST,
          tools: T.comms,
        },
        "CommunicationsSocialDirector",
        4,
      ),
      w(
        "w075",
        {
          name: "CaptionHashtagWriter",
          responsibility: "Prepare accurate titles, captions and appropriate hashtags.",
          tier: ASST,
          tools: T.comms,
        },
        "CommunicationsSocialDirector",
        5,
      ),
      w(
        "w076",
        {
          name: "SocialAccountScopeAuditor",
          responsibility: "Inspect officially granted account permissions and token validity.",
          tier: OBS,
          tools: [...T.comms, ...T.sec],
        },
        "CommunicationsSocialDirector",
        6,
      ),
      w(
        "w077",
        {
          name: "MediaUploadCoordinator",
          responsibility: "Prepare uploads and validate media constraints before owner approval.",
          tier: ASST,
          tools: T.comms,
        },
        "CommunicationsSocialDirector",
        7,
      ),
      w(
        "w078",
        {
          name: "PublishingWorkflowOperator",
          responsibility: "Execute supported publishing only after individual final confirmation.",
          tier: EXE,
          tools: [...T.comms, "official-publish-api"],
        },
        "CommunicationsSocialDirector",
        8,
      ),
      w(
        "w079",
        {
          name: "CommentReplyDraftWriter",
          responsibility:
            "Draft contextual, non-spam replies for manual review; never mass-comment.",
          tier: ASST,
          tools: T.comms,
        },
        "CommunicationsSocialDirector",
        9,
      ),
      w(
        "w080",
        {
          name: "AudienceAnalyticsReporter",
          responsibility: "Summarize authorized analytics available from official sources.",
          tier: OBS,
          tools: T.comms,
        },
        "CommunicationsSocialDirector",
        10,
      ),
    ],
  },
  {
    id: "SecurityPrivacyDirector",
    name: "Security & Privacy Director",
    department: "Security, Identity, Privacy, Secrets and Compliance",
    duties:
      "Review API keys, provider permissions, session security, credential storage, OAuth grants, local bridge security, prompt injection and data exports; supervise the API Doctor.",
    kpis: [
      "exposed-secret count",
      "failed authorization tests",
      "stale-token count",
      "risk review coverage",
      "unresolved critical findings",
    ],
    workers: [
      w(
        "w081",
        {
          name: "SecurityPrivacyInspector",
          responsibility: "Audit the overall security posture and privacy flows.",
          tier: OBS,
          tools: T.sec,
        },
        "SecurityPrivacyDirector",
        1,
      ),
      w(
        "w082",
        {
          name: "ProviderAPIInspector",
          responsibility: "Verify provider routes, authentication and real API health.",
          tier: OBS,
          tools: [...T.sec, "provider-probe"],
        },
        "SecurityPrivacyDirector",
        2,
      ),
      w(
        "w083",
        {
          name: "SecretScanner",
          responsibility:
            "Scan source/build/release artifacts for exposed keys and tokens without printing secret values.",
          tier: OBS,
          tools: T.sec,
        },
        "SecurityPrivacyDirector",
        3,
      ),
      w(
        "w084",
        {
          name: "AuthenticationSessionAuditor",
          responsibility:
            "Validate session lifecycle, expiry, token rotation and account security.",
          tier: OBS,
          tools: T.sec,
        },
        "SecurityPrivacyDirector",
        4,
      ),
      w(
        "w085",
        {
          name: "PermissionPolicyAuditor",
          responsibility: "Verify every tool call against capability scopes and owner approvals.",
          tier: OBS,
          tools: T.sec,
        },
        "SecurityPrivacyDirector",
        5,
      ),
      w(
        "w086",
        {
          name: "PluginSandboxReviewer",
          responsibility: "Review plugin permissions, dependencies and execution isolation.",
          tier: OBS,
          tools: T.sec,
        },
        "SecurityPrivacyDirector",
        6,
      ),
      w(
        "w087",
        {
          name: "DataPrivacyReviewer",
          responsibility: "Inspect what data leaves the device and confirm consent boundaries.",
          tier: OBS,
          tools: T.sec,
        },
        "SecurityPrivacyDirector",
        7,
      ),
      w(
        "w088",
        {
          name: "BackupRestoreGuardian",
          responsibility: "Verify encrypted/appropriate backups and restore drills.",
          tier: OBS,
          tools: T.sec,
        },
        "SecurityPrivacyDirector",
        8,
      ),
      w(
        "w089",
        {
          name: "ThreatModelAnalyst",
          responsibility: "Model abuse cases, prompt injection, SSRF, CSRF and local bridge risks.",
          tier: OBS,
          tools: T.sec,
        },
        "SecurityPrivacyDirector",
        9,
      ),
      w(
        "w090",
        {
          name: "IncidentResponseCoordinator",
          responsibility: "Contain, document and present recovery options for security failures.",
          tier: ASST,
          tools: T.sec,
        },
        "SecurityPrivacyDirector",
        10,
      ),
    ],
  },
  {
    id: "QualityReleaseDirector",
    name: "Quality & Release Director",
    department: "QA, Performance, Accessibility, Installer and Release Engineering",
    duties:
      "Own acceptance criteria, coordinate testing, verify worker outputs, run regressions, inspect layout, benchmark performance, validate artifacts, build installers and release notes.",
    kpis: [
      "acceptance coverage",
      "reproducible test results",
      "unresolved release blockers",
      "accessibility checks",
      "artifact integrity",
    ],
    workers: [
      w(
        "w091",
        {
          name: "TestRegressionInspector",
          responsibility: "Run the test matrix and compare before/after results.",
          tier: OBS,
          tools: T.qa,
        },
        "QualityReleaseDirector",
        1,
      ),
      w(
        "w092",
        {
          name: "ReleaseBuilder",
          responsibility: "Build approved release artifacts and manifests.",
          tier: ASST,
          tools: T.qa,
        },
        "QualityReleaseDirector",
        2,
      ),
      w(
        "w093",
        {
          name: "UIResponsiveInspector",
          responsibility: "Inspect viewport fit, clickability, overflow and accessibility.",
          tier: OBS,
          tools: T.qa,
        },
        "QualityReleaseDirector",
        3,
      ),
      w(
        "w094",
        {
          name: "DatabaseMemoryInspector",
          responsibility: "Verify schema, migrations, RLS, integrity and task memory.",
          tier: OBS,
          tools: T.qa,
        },
        "QualityReleaseDirector",
        4,
      ),
      w(
        "w095",
        {
          name: "OllamaRuntimeInspector",
          responsibility: "Check local server, models, generation and resource needs.",
          tier: OBS,
          tools: [...T.qa, "ollama-probe"],
        },
        "QualityReleaseDirector",
        5,
      ),
      w(
        "w096",
        {
          name: "PerformanceProfiler",
          responsibility: "Benchmark load time, memory, CPU, latency and background concurrency.",
          tier: OBS,
          tools: T.qa,
        },
        "QualityReleaseDirector",
        6,
      ),
      w(
        "w097",
        {
          name: "AccessibilityTester",
          responsibility: "Check keyboard access, focus, contrast, labels and reduced motion.",
          tier: OBS,
          tools: T.qa,
        },
        "QualityReleaseDirector",
        7,
      ),
      w(
        "w098",
        {
          name: "InstallerBuilder",
          responsibility:
            "Create/test Windows PowerShell 5.1 installer, repair and uninstall flows.",
          tier: ASST,
          tools: T.qa,
        },
        "QualityReleaseDirector",
        8,
      ),
      w(
        "w099",
        {
          name: "DocumentationWriter",
          responsibility: "Keep README, operator manual, setup and troubleshooting current.",
          tier: ASST,
          tools: T.qa,
        },
        "QualityReleaseDirector",
        9,
      ),
      w(
        "w100",
        {
          name: "AcceptanceEvidenceAuditor",
          responsibility:
            "Ensure every PASS has reproducible evidence and every blocker is visible.",
          tier: OBS,
          tools: T.qa,
        },
        "QualityReleaseDirector",
        10,
      ),
    ],
  },
];

export const ALL_WORKERS: WorkerSpec[] = DEPARTMENT_LEADERS.flatMap((l) => l.workers);

export function getWorker(id: string): WorkerSpec | undefined {
  return ALL_WORKERS.find((wk) => wk.id === id || wk.name === id);
}

export function getLeader(id: string): DepartmentLeaderSpec | undefined {
  return DEPARTMENT_LEADERS.find((l) => l.id === id);
}

export function workersOf(leaderId: string): WorkerSpec[] {
  return getLeader(leaderId)?.workers ?? [];
}

// ---------------------------------------------------------------------------
// Legacy compatibility: the original 30 agent IDs remain valid aliases.
// Only one canonical implementation executes; aliases resolve via this map.
// ---------------------------------------------------------------------------

export type LegacyAliasDestination =
  | { kind: "executive" }
  | { kind: "worker"; workerId: string }
  | { kind: "composite"; workerIds: string[] };

export interface LegacyAlias {
  legacyId: string;
  legacyName: string;
  destination: LegacyAliasDestination;
  leaderId: string | null;
}

function alias(
  legacyId: string,
  legacyName: string,
  workerIds: string[],
  leaderId: string | null,
): LegacyAlias {
  if (workerIds.length === 1) {
    return {
      legacyId,
      legacyName,
      destination: { kind: "worker", workerId: workerIds[0] },
      leaderId,
    };
  }
  if (workerIds.length === 0) {
    return { legacyId, legacyName, destination: { kind: "executive" }, leaderId: null };
  }
  return { legacyId, legacyName, destination: { kind: "composite", workerIds }, leaderId };
}

export const LEGACY_ALIASES: LegacyAlias[] = [
  alias("orchestrator", "ANISOrchestrator", [], null),
  alias("web-research", "WebResearch", ["w021"], "ResearchIntelligenceDirector"),
  alias("lecture-pdf", "LecturePDF", ["w036"], "EducationProfessorDirector"),
  alias("whiteboard-tutor", "WhiteboardTutor", ["w037"], "EducationProfessorDirector"),
  alias("camera-vision", "CameraVision", ["w046"], "PCSystemsOperationsDirector"),
  alias("app-automation", "AppAutomation", ["w042", "w043"], "PCSystemsOperationsDirector"),
  alias("notification-hub", "NotificationHub", ["w071"], "CommunicationsSocialDirector"),
  alias("comms-assistant", "CommsAssistant", ["w072", "w073"], "CommunicationsSocialDirector"),
  alias("system-settings", "SystemSettings", ["w050"], "PCSystemsOperationsDirector"),
  alias("self-code-dev", "SelfCodeDev", ["w016", "w019"], "EngineeringDirector"),
  alias("memory-watchdog", "MemoryWatchdog", ["w007", "w010"], "ChiefOfStaffOperations"),
  alias("browser-reader", "BrowserReader", ["w023"], "ResearchIntelligenceDirector"),
  alias("gis-geo", "GISGeoAnalyst", ["w035"], "EducationProfessorDirector"),
  alias("math-science", "MathScienceTutor", ["w032", "w033"], "EducationProfessorDirector"),
  alias("file-workspace", "FileWorkspaceManager", ["w048"], "PCSystemsOperationsDirector"),
  alias("scheduler", "SchedulerWorkflow", ["w005", "w004"], "ChiefOfStaffOperations"),
  alias(
    "video-producer",
    "VideoProducer",
    ["w052", "w053", "w060"],
    "CreativeMediaProductionDirector",
  ),
  alias("music-composer", "MusicAudioComposer", ["w059"], "CreativeMediaProductionDirector"),
  alias("data-analyst", "DataAnalyst", ["w063", "w062"], "DataGISAnalyticsDirector"),
  alias("qa-security", "QASecurityAuditor", ["w091", "w081"], "QualityReleaseDirector"),
  alias("RepositoryInspector", "RepositoryInspector", ["w011"], "EngineeringDirector"),
  alias("ArchitectureInspector", "ArchitectureInspector", ["w012"], "EngineeringDirector"),
  alias("UIResponsiveInspector", "UIResponsiveInspector", ["w093"], "QualityReleaseDirector"),
  alias("ProviderAPIInspector", "ProviderAPIInspector", ["w082"], "SecurityPrivacyDirector"),
  alias(
    "SecurityPrivacyInspector",
    "SecurityPrivacyInspector",
    ["w081"],
    "SecurityPrivacyDirector",
  ),
  alias("DatabaseMemoryInspector", "DatabaseMemoryInspector", ["w094"], "QualityReleaseDirector"),
  alias("OllamaRuntimeInspector", "OllamaRuntimeInspector", ["w095"], "QualityReleaseDirector"),
  alias(
    "WindowsBridgeInspector",
    "WindowsBridgeInspector",
    ["w041"],
    "PCSystemsOperationsDirector",
  ),
  alias("TestRegressionInspector", "TestRegressionInspector", ["w091"], "QualityReleaseDirector"),
  alias("ReleaseBuilder", "ReleaseBuilder", ["w092"], "QualityReleaseDirector"),
];

/** Resolve a legacy agent id/name to its canonical destination(s). */
export function resolveLegacy(legacyIdOrName: string): LegacyAlias | undefined {
  const key = legacyIdOrName.trim();
  return LEGACY_ALIASES.find((a) => a.legacyId === key || a.legacyName === key);
}

/** Resolve a legacy alias to concrete worker specs (empty for the executive). */
export function resolveLegacyWorkers(legacyIdOrName: string): WorkerSpec[] {
  const a = resolveLegacy(legacyIdOrName);
  if (!a) return [];
  if (a.destination.kind === "worker") {
    const wk = getWorker(a.destination.workerId);
    return wk ? [wk] : [];
  }
  if (a.destination.kind === "composite") {
    return a.destination.workerIds
      .map((id) => getWorker(id))
      .filter((x): x is WorkerSpec => Boolean(x));
  }
  return [];
}

/** Structured migration report: old ID → canonical ID → leader → department. */
export function migrationReport(): Array<{
  legacyId: string;
  legacyName: string;
  canonical: string[];
  leader: string | null;
}> {
  return LEGACY_ALIASES.map((a) => {
    const workers = resolveLegacyWorkers(a.legacyId);
    return {
      legacyId: a.legacyId,
      legacyName: a.legacyName,
      canonical: workers.length > 0 ? workers.map((wk) => wk.id) : ["anis-executive"],
      leader: a.leaderId,
    };
  });
}
