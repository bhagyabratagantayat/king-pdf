export type ToolCategory =
  | 'organize'
  | 'optimize'
  | 'convert-to'
  | 'convert-from'
  | 'edit'
  | 'security'
  | 'intelligence';

export type WorkerType = 'pdf' | 'conversion' | 'ocr' | 'ai';

export interface ToolFaqItem {
  question: string;
  answer: string;
}

export interface ToolDefinition {
  id: number;
  slug: string;
  name: string;
  category: ToolCategory;
  categoryLabel: string;
  workerType: WorkerType;
  shortDescription: string;
  heroTitle: string;
  heroSubtitle: string;
  acceptedExtensions: string[];
  acceptedMimes: string[];
  minFiles: number;
  maxFiles: number;
  allowUrlOrTextInput?: boolean;
  isAiTool?: boolean;
  requiresConsent?: boolean;
  supportsBrowserFallback?: boolean;
  popular?: boolean;
  featured?: boolean;
  badge?: string;
  relatedSlugs: string[];
  supportedFormatsNote: string;
  limitations: string[];
  howToSteps: string[];
  privacyNote: string;
  metaTitle: string;
  metaDescription: string;
  faqs: ToolFaqItem[];
}

export type JobStatus =
  | 'queued'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'expired';

export interface UploadedFileDTO {
  fileId: string;
  filename: string;
  declaredMime: string;
  detectedMime: string;
  extension: string;
  sizeBytes: number;
  sha256Digest: string;
  pageCount?: number;
  isEncrypted?: boolean;
  createdAt: string;
  expiresAt: string;
}

export interface GeneratedFileDTO {
  fileId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256Digest: string;
  downloadUrl: string;
  validationPassed: boolean;
  validationSummary?: Record<string, unknown>;
  expiresAt: string;
}

export interface JobEventDTO {
  id: number;
  eventType: string;
  message: string;
  progressPercent: number;
  createdAt: string;
}

export interface ProcessingJobDTO {
  jobId: string;
  toolSlug: string;
  status: JobStatus;
  progressPercent: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  resultMeta?: Record<string, unknown> | null;
  outputs: GeneratedFileDTO[];
  events?: JobEventDTO[];
  queuedAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  expiresAt: string;
}

export interface UserDTO {
  id: string;
  email: string;
  displayName: string;
  role: 'guest' | 'user' | 'admin' | 'auditor';
  planSlug: 'guest' | 'free' | 'pro' | 'business';
  createdAt: string;
}

export interface CategoryMeta {
  slug: ToolCategory;
  label: string;
  description: string;
  accentClass: string;
}
