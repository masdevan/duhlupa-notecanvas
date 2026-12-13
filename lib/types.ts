export type Tab = {
  id: number;
  content: string;
};

export type TableTab = {
  id: number;
  name: string;
  columns: string[];
  colWidths: number[];
  rows: string[][];
};

export type TablesState = {
  tables: TableTab[];
  activeId: number;
  counter: number;
};

export type GalleryImage = {
  id: number;
  name: string;
  type: string;
  dataUrl: string;
};

export type GalleryFolder = {
  id: number;
  name: string;
  createdAt: number;
};

export type GalleryEntry = {
  id: number;
  folderId: number;
};

export type GalleryState = {
  images: (GalleryImage & { folderId?: number })[];
  counter: number;
  folders?: GalleryFolder[];
  folderCounter?: number;
};

export type GalleryManifest = {
  folders: GalleryFolder[];
  entries: GalleryEntry[];
  folderCounter: number;
  counter: number;
};

export type DrawingPoint = {
  x: number;
  y: number;
};

export type DrawingBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export type DrawingShapeKind =
  | "pen"
  | "line"
  | "arrow"
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "triangle"
  | "text";

export type DrawingTool =
  | DrawingShapeKind
  | "circle"
  | "eraser"
  | "hand"
  | "select";

export type DrawingShape = {
  id: number;
  kind: DrawingShapeKind;
  color: string;
  width: number;
  points: DrawingPoint[];
  text?: string;
  fontSize?: number;
};

export type DrawingTab = {
  id: number;
  name: string;
  shapes: DrawingShape[];
  counter: number;
};

export type DrawingState = {
  drawings: DrawingTab[];
  activeId: number;
  counter: number;
};

export type AppState = {
  tabs: Tab[];
  activeId: number;
  counter: number;
  wrapWidth: number | null;
  accentColor: string;
  textColor: string;
  fontFamily: string;
  letterSpacing: number;
  contentPosition: "left" | "right";
};

export type RecordingFolder = {
  id: number;
  name: string;
  createdAt: number;
};

export type Recording = {
  id: number;
  folderId: number;
  name: string;
  createdAt: number;
  durationMs: number;
  mimeType: string;
  size: number;
};

export type RecordingsState = {
  folders: RecordingFolder[];
  recordings: Recording[];
  folderCounter: number;
  recordingCounter: number;
};

export type StoredAudio = {
  id: number;
  mimeType: string;
  data: ArrayBuffer;
};

export type VideoFolder = {
  id: number;
  name: string;
  createdAt: number;
};

export type VideoClip = {
  id: number;
  folderId: number;
  name: string;
  createdAt: number;
  durationMs: number;
  mimeType: string;
  size: number;
};

export type VideosState = {
  folders: VideoFolder[];
  clips: VideoClip[];
  folderCounter: number;
  counter: number;
};

export type StoredVideo = {
  id: number;
  mimeType: string;
  data: ArrayBuffer;
};

export type KanbanChecklistItem = {
  id: number;
  text: string;
  done: boolean;
};

export type KanbanCard = {
  id: number;
  title: string;
  description: string;
  color: string | null;
  dueDate: string | null;
  checklist: KanbanChecklistItem[];
  createdAt: number;
};

export type KanbanColumn = {
  id: number;
  name: string;
  color: string | null;
  cards: KanbanCard[];
};

export type KanbanBoard = {
  id: number;
  name: string;
  createdAt: number;
  columns: KanbanColumn[];
};

export type KanbanState = {
  boards: KanbanBoard[];
  boardCounter: number;
  columnCounter: number;
  cardCounter: number;
};
