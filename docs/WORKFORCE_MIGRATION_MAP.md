# ANIS 3.0 - Legacy Agent Migration Map

Generated from src/lib/anis/workforce.ts (the single canonical registry).
Legacy aliases registered: **30** of the required 30.

Rules:

- One canonical implementation executes; legacy IDs are read-only aliases (resolveLegacy, resolveLegacyWorkers).
- Composite aliases delegate to multiple workers; nothing is duplicated or double-counted.
- orchestrator / ANISOrchestrator resolves to the ANIS executive itself, not to a worker.
- A migration test (src/test/workforce.test.ts) resolves all 30 old IDs and asserts every alias points to a valid leader/worker destination.

| Legacy ID / name | Canonical destination | Department leader |
|---|---|---|
| `orchestrator` / `ANISOrchestrator` | ANIS executive (not counted among the 100 workers) | `ANIS executive` |
| `web-research` / `WebResearch` | `w021` WebResearcher | `ResearchIntelligenceDirector` |
| `lecture-pdf` / `LecturePDF` | `w036` LectureNoteMaker | `EducationProfessorDirector` |
| `whiteboard-tutor` / `WhiteboardTutor` | `w037` WhiteboardDesigner | `EducationProfessorDirector` |
| `camera-vision` / `CameraVision` | `w046` CameraDeviceManager | `PCSystemsOperationsDirector` |
| `app-automation` / `AppAutomation` | `w042` AppLauncherOperator + `w043` WindowWorkspaceManager | `PCSystemsOperationsDirector` |
| `notification-hub` / `NotificationHub` | `w071` NotificationTriageAgent | `CommunicationsSocialDirector` |
| `comms-assistant` / `CommsAssistant` | `w072` EmailDraftWriter + `w073` WhatsAppDraftWriter | `CommunicationsSocialDirector` |
| `system-settings` / `SystemSettings` | `w050` WindowsSettingsAdvisor | `PCSystemsOperationsDirector` |
| `self-code-dev` / `SelfCodeDev` | `w016` CodeDebugger + `w019` CodeReviewer | `EngineeringDirector` |
| `memory-watchdog` / `MemoryWatchdog` | `w007` CheckpointKeeper + `w010` CompletionArchivist | `ChiefOfStaffOperations` |
| `browser-reader` / `BrowserReader` | `w023` BrowserPageReader | `ResearchIntelligenceDirector` |
| `gis-geo` / `GISGeoAnalyst` | `w035` GISRemoteSensingTutor | `EducationProfessorDirector` |
| `math-science` / `MathScienceTutor` | `w032` MathProblemTutor + `w033` ScienceTutor | `EducationProfessorDirector` |
| `file-workspace` / `FileWorkspaceManager` | `w048` FileWorkspaceOperator | `PCSystemsOperationsDirector` |
| `scheduler` / `SchedulerWorkflow` | `w005` CalendarScheduler + `w004` DependencyCoordinator | `ChiefOfStaffOperations` |
| `video-producer` / `VideoProducer` | `w052` VideoScriptwriter + `w053` StoryboardDirector + `w060` MediaRenderQA | `CreativeMediaProductionDirector` |
| `music-composer` / `MusicAudioComposer` | `w059` MusicSoundDesigner | `CreativeMediaProductionDirector` |
| `data-analyst` / `DataAnalyst` | `w063` StatisticsAnalyst + `w062` CSVExcelAnalyst | `DataGISAnalyticsDirector` |
| `qa-security` / `QASecurityAuditor` | `w091` TestRegressionInspector + `w081` SecurityPrivacyInspector | `QualityReleaseDirector` |
| `RepositoryInspector` / `RepositoryInspector` | `w011` RepositoryInspector | `EngineeringDirector` |
| `ArchitectureInspector` / `ArchitectureInspector` | `w012` ArchitectureInspector | `EngineeringDirector` |
| `UIResponsiveInspector` / `UIResponsiveInspector` | `w093` UIResponsiveInspector | `QualityReleaseDirector` |
| `ProviderAPIInspector` / `ProviderAPIInspector` | `w082` ProviderAPIInspector | `SecurityPrivacyDirector` |
| `SecurityPrivacyInspector` / `SecurityPrivacyInspector` | `w081` SecurityPrivacyInspector | `SecurityPrivacyDirector` |
| `DatabaseMemoryInspector` / `DatabaseMemoryInspector` | `w094` DatabaseMemoryInspector | `QualityReleaseDirector` |
| `OllamaRuntimeInspector` / `OllamaRuntimeInspector` | `w095` OllamaRuntimeInspector | `QualityReleaseDirector` |
| `WindowsBridgeInspector` / `WindowsBridgeInspector` | `w041` WindowsBridgeInspector | `PCSystemsOperationsDirector` |
| `TestRegressionInspector` / `TestRegressionInspector` | `w091` TestRegressionInspector | `QualityReleaseDirector` |
| `ReleaseBuilder` / `ReleaseBuilder` | `w092` ReleaseBuilder | `QualityReleaseDirector` |
