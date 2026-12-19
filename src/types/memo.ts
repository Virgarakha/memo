import type { Database } from "./database";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Team = Database["public"]["Tables"]["teams"]["Row"];
export type TeamMember = Database["public"]["Tables"]["team_members"]["Row"];
export type Space = Database["public"]["Tables"]["spaces"]["Row"];
export type Board = Database["public"]["Tables"]["boards"]["Row"];
export type BoardMember = Database["public"]["Tables"]["board_members"]["Row"];
export type BoardComment = Database["public"]["Tables"]["board_comments"]["Row"];
export type BoardAccessRequest = Database["public"]["Tables"]["board_access_requests"]["Row"];
export type MarketplaceTemplate =
  Database["public"]["Tables"]["marketplace_templates"]["Row"];
export type TemplatePurchase =
  Database["public"]["Tables"]["template_purchases"]["Row"];
export type PlanSubscription =
  Database["public"]["Tables"]["plan_subscriptions"]["Row"];
export type BoardVersion =
  Database["public"]["Tables"]["board_versions"]["Row"];
export type AppNotification =
  Database["public"]["Tables"]["notifications"]["Row"];
export type TeamInvitation =
  Database["public"]["Tables"]["team_invitations"]["Row"];
export type PaymentOrder =
  Database["public"]["Tables"]["payment_orders"]["Row"];
export type CreatorPayout =
  Database["public"]["Tables"]["creator_payouts"]["Row"];
export type McpAccessToken =
  Database["public"]["Tables"]["mcp_access_tokens"]["Row"];
export type WorkspaceComponent =
  Database["public"]["Tables"]["workspace_components"]["Row"];
export type BoardWebhook =
  Database["public"]["Tables"]["board_webhooks"]["Row"];
export type SyncedBlock =
  Database["public"]["Tables"]["synced_blocks"]["Row"];
export type WorkspacePlugin =
  Database["public"]["Tables"]["workspace_plugins"]["Row"];
export type BoardAuditLog =
  Database["public"]["Tables"]["board_audit_logs"]["Row"];
export type BoardForm = Database["public"]["Tables"]["board_forms"]["Row"];

export type FormFieldType = "short_text" | "long_text" | "select" | "rating" | "email";

export interface FormFieldDef {
  id: string;
  label: string;
  type: FormFieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
}

export type BoardThemeKey = "light" | "dark" | "blueprint" | "sepia" | "contrast";

export interface BoardPageDef {
  id: string;
  name: string;
}

export interface CameraViewBookmark {
  id: string;
  name: string;
  x: number;
  y: number;
  zoom: number;
  pageId?: string;
  createdByName?: string;
  createdAt: string;
}

export interface DashboardInboxItem {
  id: string;
  kind: "mention" | "comment" | "kanban" | "table" | "checklist";
  boardId: string;
  boardTitle: string;
  title: string;
  preview: string;
  authorName?: string;
  badge?: string;
  widgetId?: string;
  commentId?: string;
  updatedAt: string;
}

export type PlanTier = "free" | "starter" | "business";

export type WidgetType =
  | "sticky"
  | "shape"
  | "text"
  | "frame"
  | "connector"
  | "pen"
  | "image"
  | "embed"
  | "table"
  | "kanban"
  | "doc"
  | "prototype"
  | "timeline"
  | "matrix"
  | "journey"
  | "engage"
  | "talktrack"
  | "flow"
  | "diagram"
  | "code"
  | "sticker"
  | "artifact"
  | "chart"
  | "gantt"
  | "db_table"
  | "kpi_card";

export type ShapeVariant = "rect" | "rounded" | "circle" | "diamond" | "pill";
export type ConnectorRouting = "straight" | "curved" | "elbow";
export type ConnectorArrowStyle =
  | "none"
  | "arrow"
  | "diamond"
  | "circle"
  | "crowfoot";
export type ConnectorLineStyle = "solid" | "dashed" | "dotted";
export type EffectiveRole = "owner" | "editor" | "commenter" | "viewer" | "none";
export type AccessLevel = "none" | "view" | "comment" | "edit";

export interface TableColumnDef {
  id: string;
  name: string;
  kind: "text" | "status" | "priority" | "owner";
}

export interface TableWidgetData {
  columns: TableColumnDef[];
  rows: Array<Record<string, string>>;
}

export interface KanbanCardItem {
  id: string;
  text: string;
  tag: string;
}

export interface KanbanColumnDef {
  id: string;
  title: string;
  color: string;
  cards: KanbanCardItem[];
}

export interface KanbanWidgetData {
  columns: KanbanColumnDef[];
}

export type DocBlockKind =
  | "heading"
  | "paragraph"
  | "todo"
  | "callout"
  | "code"
  | "quote"
  | "divider";

export interface DocBlockItem {
  id: string;
  kind: DocBlockKind;
  text: string;
  checked?: boolean;
  calloutTone?: "info" | "warn" | "success";
  codeLanguage?: string;
}

export interface DocWidgetData {
  subtitle: string;
  blocks: DocBlockItem[];
}

export interface PrototypeScreenDef {
  title: string;
  hero: string;
  items: string[];
  cta: string;
}

export interface PrototypeWidgetData {
  device: "mobile" | "desktop";
  appName: string;
  activeScreen: number;
  screens: PrototypeScreenDef[];
}

export interface TimelineBarItem {
  id: string;
  lane: string;
  label: string;
  startCol: number;
  span: number;
  color: string;
}

export interface TimelineWidgetData {
  periods: string[];
  bars: TimelineBarItem[];
}

export interface MatrixQuadrantItem {
  id: string;
  title: string;
  color: string;
  items: string[];
}

export interface MatrixWidgetData {
  xAxisLabel: string;
  yAxisLabel: string;
  quadrants: MatrixQuadrantItem[];
}

export interface JourneyWidgetData {
  stages: string[];
  rows: Array<{ label: string; cells: string[] }>;
}

export type EngageMode = "poll" | "scale" | "wordcloud";

export interface EngageOptionItem {
  id: string;
  label: string;
  votes: number;
}

export interface EngageWordItem {
  text: string;
  count: number;
}

export interface EngageWidgetData {
  mode?: EngageMode;
  question: string;
  options: EngageOptionItem[];
  scaleCounts?: Record<string, number>;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
  words?: EngageWordItem[];
  allowPublicVote?: boolean;
  hideResults?: boolean;
}

export interface TalktrackKeyframe {
  t: number;
  x: number;
  y: number;
  zoom: number;
}

export interface TalktrackWidgetData {
  durationMs: number;
  recordedBy: string;
  createdAt: string;
  audioDataUrl?: string | null;
  videoDataUrl?: string | null;
  keyframes: TalktrackKeyframe[];
}

export type FlowTargetFormat =
  | "table"
  | "doc"
  | "kanban"
  | "diagram"
  | "prototype"
  | "sticky"
  | "kpi_card";

export interface FlowWidgetData {
  targetFormat: FlowTargetFormat;
  prompt: string;
  status: "idle" | "running" | "done" | "error";
  lastSummary?: string;
  outputWidgetId?: string | null;
  lastRunAt?: string;
}

export type DiagramShapeKind =
  | "rect"
  | "rounded"
  | "pill"
  | "circle"
  | "triangle"
  | "triangle_down"
  | "diamond"
  | "parallelogram"
  | "hexagon"
  | "trapezoid"
  | "cylinder"
  | "document"
  | "subroutine"
  | "callout"
  | "star"
  | "arrow_right"
  | "arrow_left"
  | "arrow_double"
  | "pentagon"
  | "octagon"
  | "cloud"
  | "plus"
  | "delay"
  | "display"
  | "manual_input"
  | "brace_left"
  | "brace_right"
  | "tag_right"
  | "summing_junction"
  | "or_junction";

export interface DiagramNodeItem {
  id: string;
  shape: DiagramShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fill: string;
  stroke: string;
  textColor: string;
  fontSize?: number;
  bold?: boolean;
  locked?: boolean;
  classTag?: string;
}

export interface DiagramEdgeItem {
  id: string;
  from: string;
  to: string;
  label?: string;
  routing?: "curved" | "elbow" | "straight";
  dashed?: boolean;
  stroke?: string;
  startArrow?: boolean;
  endArrow?: boolean;
  fromSide?: "top" | "right" | "bottom" | "left";
  toSide?: "top" | "right" | "bottom" | "left";
}

export interface DiagramWidgetData {
  direction: "TD" | "LR";
  mermaidCode: string;
  nodes: DiagramNodeItem[];
  edges: DiagramEdgeItem[];
}

export type CodeLanguageId =
  | "typescript"
  | "javascript"
  | "python"
  | "sql"
  | "json"
  | "bash"
  | "go"
  | "rust"
  | "html";

export interface CodeWidgetData {
  language: CodeLanguageId;
  theme: "dark" | "light";
  showLineNumbers: boolean;
  code: string;
}

export interface StickerWidgetData {
  emoji: string;
  label?: string;
  badgeColor?: string;
}

export interface ArtifactWidgetData {
  preset?: "dashboard" | "calculator" | "landing" | "chart" | "custom";
  html: string;
  theme?: "light" | "dark";
}

export type LiveChartKind = "bar" | "line" | "donut" | "funnel";

export interface ChartWidgetData {
  title: string;
  chartType: LiveChartKind;
  sourceTableWidgetId?: string | null;
  labelColumnId?: string | null;
  valueColumnId?: string | null;
  accentColor?: string;
  fallbackRows?: Array<{ label: string; value: number }>;
}

export interface GanttTaskItem {
  id: string;
  title: string;
  lane: string;
  owner: string;
  startDay: number;
  durationDays: number;
  progress: number;
  color: string;
  dependsOnId?: string | null;
}

export interface GanttWidgetData {
  startDateIso: string;
  totalDays: number;
  tasks: GanttTaskItem[];
}

export interface FrameAutoLayout {
  mode: "none" | "horizontal" | "vertical";
  gap: number;
  align: "start" | "center" | "end" | "stretch";
}

export interface WidgetBacklink {
  boardId: string;
  boardTitle: string;
  widgetId?: string | null;
  pageId?: string | null;
  label?: string;
}

export type DbColumnType =
  | "uuid"
  | "text"
  | "int"
  | "bigint"
  | "numeric"
  | "boolean"
  | "jsonb"
  | "timestamptz"
  | "date";

export interface DbColumnDef {
  id: string;
  name: string;
  dataType: DbColumnType;
  isPk?: boolean;
  isFk?: boolean;
  isNullable?: boolean;
  isUnique?: boolean;
  defaultValue?: string;
  referencesTable?: string;
}

export interface DbTableWidgetData {
  tableName: string;
  schemaName?: string;
  accentColor?: string;
  columns: DbColumnDef[];
}

export interface EmbedWidgetData {
  rawUrl: string;
  embedUrl: string;
  provider:
    | "youtube"
    | "figma"
    | "loom"
    | "vimeo"
    | "gmaps"
    | "gdocs"
    | "pdf"
    | "web";
}

export interface MindMapNodeMeta {
  rootId: string;
  parentId: string | null;
  branchColor: string;
  direction?: "right" | "left";
  collapsed?: boolean;
}

export type KpiDataSource = "manual" | "json_api" | "csv" | "github_repo";
export type KpiCsvAggregation = "sum" | "avg" | "count" | "max" | "min";

export interface KpiCardWidgetData {
  source: KpiDataSource;
  metricLabel: string;
  value: string;
  prefix?: string;
  suffix?: string;
  delta?: string;
  deltaPositive?: boolean;
  accentColor?: string;
  sparkline?: number[];
  // JSON API or GitHub Repo live source
  apiUrl?: string;
  jsonPath?: string;
  githubRepo?: string;
  githubMetric?: "stargazers_count" | "open_issues_count" | "forks_count" | "subscribers_count";
  // CSV source
  csvText?: string;
  csvColumn?: string;
  csvAgg?: KpiCsvAggregation;
  // Auto-refresh interval in seconds (0 = manual)
  refreshIntervalSec?: number;
  lastSyncedAt?: string;
  lastError?: string | null;
}

export type FlowTransitionType = "slide" | "dissolve" | "zoom" | "instant";

export interface WidgetStyle {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  textColor?: string;
  fontSize?: number;
  fontFamily?: "sans" | "display" | "hand" | "mono";
  textAlign?: "left" | "center" | "right";
  variant?: ShapeVariant;
  // Custom Frame & Figma Layer properties
  framePadding?: number;
  borderRadius?: number;
  clipContent?: boolean;
  autoHug?: boolean;
  autoLayout?: FrameAutoLayout;
  opacity?: number;
  shadow?: "none" | "sm" | "md" | "lg";
  penSmooth?: boolean;
  syncedBlockId?: string | null;
  backlinks?: WidgetBacklink[];
  facilitatorLocked?: boolean;
  layerName?: string;
  groupName?: string;
  hidden?: boolean;
  // Figma-Prototype-style Presentation Flow Arrow metadata (Frame A -> Frame B)
  nextFrameId?: string | null;
  isFlowStart?: boolean;
  flowFromSide?: "top" | "right" | "bottom" | "left";
  flowTransition?: FlowTransitionType;
  speakerNotes?: string;
  // Interactive Clickable Hotspot link from any widget inside a Frame -> Target Frame
  prototypeTargetFrameId?: string | null;
  prototypeFromSide?: "top" | "right" | "bottom" | "left";
  prototypeTransition?: FlowTransitionType;
  // Multi-select Group ID (Ctrl+G / Ctrl+Shift+G)
  groupId?: string | null;
  // Native Mind Map tree metadata
  mindMapNode?: MindMapNodeMeta;
  // Rich Embed metadata (YouTube, Figma, Loom, PDF, etc.)
  embedData?: EmbedWidgetData;
  // Connector fields
  fromId?: string | null;
  toId?: string | null;
  endX?: number;
  endY?: number;
  routing?: ConnectorRouting;
  endArrow?: boolean;
  startArrow?: boolean;
  startArrowStyle?: ConnectorArrowStyle;
  endArrowStyle?: ConnectorArrowStyle;
  lineStyle?: ConnectorLineStyle;
  label?: string;
  // Freehand pen points relative to (x, y)
  points?: Array<[number, number]>;
  penPressures?: number[];
  penVariableWidth?: boolean;
  // Reactions / Votes
  votes?: number;
  reactions?: Record<string, string[]>;
  // Image widget fields
  imageUrl?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  uploading?: boolean;
  imageBorderRadius?: number;
  imageShadow?: boolean;
  // Miro Structured Formats Data
  tableData?: TableWidgetData;
  kanbanData?: KanbanWidgetData;
  docData?: DocWidgetData;
  prototypeData?: PrototypeWidgetData;
  timelineData?: TimelineWidgetData;
  matrixData?: MatrixWidgetData;
  journeyData?: JourneyWidgetData;
  engageData?: EngageWidgetData;
  talktrackData?: TalktrackWidgetData;
  flowData?: FlowWidgetData;
  diagramData?: DiagramWidgetData;
  codeData?: CodeWidgetData;
  stickerData?: StickerWidgetData;
  artifactData?: ArtifactWidgetData;
  chartData?: ChartWidgetData;
  ganttData?: GanttWidgetData;
  dbTableData?: DbTableWidgetData;
  kpiData?: KpiCardWidgetData;
  githubRepo?: string;
  githubIssueNumber?: number;
  githubIssueUrl?: string;
  storyPoints?: string | number;
  iconKey?: string;
}

export interface CanvasWidget {
  id: string;
  board_id: string;
  page_id?: string;
  parent_frame_id: string | null;
  type: WidgetType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  z_index: number;
  content: string;
  style: WidgetStyle;
  is_locked: boolean;
  created_by: string | null;
  author_name: string;
  created_at?: string;
  updated_at?: string;
}

export interface BoardSessionInfo {
  board_exists: boolean;
  raw_role: EffectiveRole;
  effective_role: EffectiveRole;
  is_quota_locked: boolean;
}

export interface LivePresenceUser {
  clientId: string;
  userId: string | null;
  name: string;
  color: string;
  avatarUrl?: string | null;
  isVisitor: boolean;
  cursorX: number | null;
  cursorY: number | null;
  selectedIds: string[];
  camera?: {
    x: number;
    y: number;
    zoom: number;
  };
  isFollowingId?: string | null;
  cursorChat?: string | null;
}

export type CanvasTool =
  | "select"
  | "hand"
  | "sticky"
  | "shape"
  | "text"
  | "connector"
  | "frame"
  | "pen"
  | "laser"
  | "comment"
  | "stamp";

export interface HistoryCommand {
  label: string;
  before: CanvasWidget[];
  after: CanvasWidget[];
}
