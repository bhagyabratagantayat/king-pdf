import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export interface WorkerProgressUpdate {
  percent: number;
  message: string;
}

export interface WorkerExecutionRequest {
  pythonBin: string;
  workerEntrypoint: string;
  jobId: string;
  toolSlug: string;
  workDir: string;
  inputFiles: Array<{
    fileId: string;
    originalName: string;
    extension: string;
    detectedMime: string;
    decryptedTempPath: string;
  }>;
  outputDir: string;
  options: Record<string, unknown>;
  runtimeHints: {
    chromiumExecutablePath?: string;
    libreofficeBin?: string;
    enableExternalAi?: boolean;
    aiProviderBaseUrl?: string;
    aiProviderApiKey?: string;
    aiProviderModel?: string;
  };
  timeoutMs: number;
  abortSignal?: AbortSignal;
  onProgress?: (update: WorkerProgressUpdate) => void;
}

export interface WorkerExecutionResult {
  success: boolean;
  outputs: Array<{
    filename: string;
    mimeType: string;
    tempPath: string;
    validationPassed: boolean;
    validationSummary: Record<string, unknown>;
  }>;
  resultMeta: Record<string, unknown>;
  errorCode?: string;
  errorMessage?: string;
  durationMs: number;
}

export async function executePythonWorker(req: WorkerExecutionRequest): Promise<WorkerExecutionResult> {
  const startedAt = Date.now();
  fs.mkdirSync(req.workDir, { recursive: true });
  fs.mkdirSync(req.outputDir, { recursive: true });

  const specPath = path.join(req.workDir, 'job_spec.json');
  const resultPath = path.join(req.workDir, 'job_result.json');

  const payload = {
    jobId: req.jobId,
    toolSlug: req.toolSlug,
    workDir: req.workDir,
    outputDir: req.outputDir,
    resultPath,
    inputFiles: req.inputFiles,
    options: req.options,
    runtimeHints: req.runtimeHints,
  };
  fs.writeFileSync(specPath, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 });

  return new Promise<WorkerExecutionResult>((resolve) => {
    let finished = false;
    let stderrTail = '';

    const child = spawn(req.pythonBin, ['-u', req.workerEntrypoint, '--spec', specPath], {
      cwd: path.dirname(req.workerEntrypoint),
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
      },
    });

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        try {
          child.kill('SIGTERM');
          setTimeout(() => {
            try {
              child.kill('SIGKILL');
            } catch {
              // ignore already exited
            }
          }, 1500);
        } catch {
          // ignore
        }
        resolve({
          success: false,
          outputs: [],
          resultMeta: {},
          errorCode: 'JOB_TIMEOUT',
          errorMessage: `Processing exceeded timeout limit of ${Math.round(req.timeoutMs / 1000)}s.`,
          durationMs: Date.now() - startedAt,
        });
      }
    }, req.timeoutMs);

    const onAbort = () => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        try {
          child.kill('SIGTERM');
        } catch {
          // ignore
        }
        resolve({
          success: false,
          outputs: [],
          resultMeta: {},
          errorCode: 'JOB_CANCELLED',
          errorMessage: 'Processing was cancelled by user request.',
          durationMs: Date.now() - startedAt,
        });
      }
    };

    if (req.abortSignal) {
      if (req.abortSignal.aborted) {
        onAbort();
        return;
      }
      req.abortSignal.addEventListener('abort', onAbort, { once: true });
    }

    let stdoutBuffer = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdoutBuffer += chunk.toString('utf8');
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() ?? '';
      for (const line of lines) {
        if (line.startsWith('PROGRESS:')) {
          try {
            const parsed = JSON.parse(line.slice('PROGRESS:'.length)) as WorkerProgressUpdate;
            req.onProgress?.(parsed);
          } catch {
            // ignore non-json progress noise
          }
        }
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderrTail = (stderrTail + chunk.toString('utf8')).slice(-4000);
    });

    child.on('error', (err) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      req.abortSignal?.removeEventListener('abort', onAbort);
      resolve({
        success: false,
        outputs: [],
        resultMeta: {},
        errorCode: 'WORKER_SPAWN_ERROR',
        errorMessage: `Failed to start processing worker: ${err.message}`,
        durationMs: Date.now() - startedAt,
      });
    });

    child.on('close', (code) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      req.abortSignal?.removeEventListener('abort', onAbort);

      if (fs.existsSync(resultPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(resultPath, 'utf8')) as Omit<
            WorkerExecutionResult,
            'durationMs'
          >;
          resolve({
            ...parsed,
            durationMs: Date.now() - startedAt,
          });
          return;
        } catch {
          // fall through to generic error
        }
      }

      resolve({
        success: false,
        outputs: [],
        resultMeta: {},
        errorCode: 'WORKER_EXIT_FAILURE',
        errorMessage:
          stderrTail.trim() || `Worker exited unexpectedly with code ${code ?? 'unknown'} without result payload.`,
        durationMs: Date.now() - startedAt,
      });
    });
  });
}
