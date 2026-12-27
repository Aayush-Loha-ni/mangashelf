import type { RepoConfig } from '../types';

const API = 'https://api.github.com';
const API_VERSION = '2022-11-28';

export class GitHubError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
  }
}

export interface RepoFile {
  path: string;
  bytes: Uint8Array;
}

export interface VerifiedRepo {
  login: string;
  fullName: string;
  htmlUrl: string;
  defaultBranch: string;
}

export type CommitStage = 'preparing' | 'uploading' | 'finalizing';

export interface CommitProgress {
  stage: CommitStage;
  done: number;
  total: number;
}

export interface CommitResult {
  commitSha: string;
  commitUrl: string;
}

interface GitRef {
  object: { sha: string };
}

interface GitCommit {
  sha: string;
  tree: { sha: string };
  html_url?: string;
}

interface GitTree {
  sha: string;
}

interface GitBlob {
  sha: string;
}

interface GitHubUser {
  login: string;
}

interface GitHubRepo {
  full_name: string;
  html_url: string;
  default_branch: string;
  permissions?: { push?: boolean };
}

function encodeBranch(branch: string): string {
  return branch
    .split('/')
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join('/');
}

function toGitHubError(status: number, message?: string, context?: 'verify' | 'commit'): GitHubError {
  if (status === 401) {
    return new GitHubError('GitHub rejected the token. Check that it is valid and has not expired.', 401);
  }
  if (status === 403) {
    if (/rate limit/i.test(message || '')) {
      return new GitHubError('GitHub rate limit reached. Wait a few minutes, then try again.', 403);
    }
    return new GitHubError(
      'This token cannot write to the repository. Give it Contents: Read and write access.',
      403,
    );
  }
  if (status === 404) {
    return new GitHubError(
      context === 'verify'
        ? 'Repository or branch not found. Check the owner, repo and branch, and give the token access to this repo.'
        : 'A required repository file or branch was not found.',
      404,
    );
  }
  if (status === 409 || status === 422) {
    return new GitHubError(message || 'GitHub could not complete this change. Try again.', status);
  }
  return new GitHubError(message ? `GitHub error: ${message}` : `GitHub request failed (${status}).`, status);
}

async function api<T>(
  path: string,
  token: string,
  init: RequestInit = {},
  context?: 'verify' | 'commit',
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': API_VERSION,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
      },
    });
  } catch {
    throw new GitHubError('Could not reach GitHub. Check your internet connection and try again.');
  }

  if (!response.ok) {
    let message: string | undefined;
    try {
      const body = (await response.json()) as { message?: string };
      message = body.message;
    } catch {
      // Ignore a non-JSON error body.
    }
    throw toGitHubError(response.status, message, context);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Return the GitHub login of the token owner. It is unique and serves as the publisher username. */
export async function fetchViewerLogin(token: string): Promise<string> {
  const user = await api<GitHubUser>('/user', token, {}, 'verify');
  return user.login;
}

/** Check the token, repository and branch before saving a connection. */
export async function verifyRepo(config: RepoConfig, token: string): Promise<VerifiedRepo> {
  const owner = config.owner.trim();
  const repo = config.repo.trim();
  const branch = config.branch.trim() || 'main';
  if (!owner || !repo) throw new GitHubError('Enter the repository owner and name.');
  if (!token.trim()) throw new GitHubError('Enter a GitHub token.');

  const repoPath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const refPath = `${repoPath}/git/ref/heads/${encodeBranch(branch)}`;

  const [user, repoInfo] = await Promise.all([
    api<GitHubUser>('/user', token, {}, 'verify'),
    api<GitHubRepo>(repoPath, token, {}, 'verify'),
  ]);

  if (repoInfo.permissions && repoInfo.permissions.push === false) {
    throw new GitHubError(
      'This token can read the repository but cannot write to it. Give it Contents: Read and write access.',
      403,
    );
  }

  try {
    await api<GitRef>(refPath, token, {}, 'verify');
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) {
      throw new GitHubError(
        `Branch "${branch}" was not found in ${repoInfo.full_name}. Check the branch name.`,
        404,
      );
    }
    throw error;
  }

  return {
    login: user.login,
    fullName: repoInfo.full_name,
    htmlUrl: repoInfo.html_url,
    defaultBranch: repoInfo.default_branch,
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Publish several files as one commit with the Git Data API.
 * Blobs go up in parallel, then one tree, one commit and one fast-forward ref update.
 * If the branch moved in the meantime, the fast-forward fails and nothing is overwritten.
 */
export async function commitFiles(
  config: RepoConfig,
  token: string,
  files: RepoFile[],
  message: string,
  options: { deletes?: string[]; onProgress?: (progress: CommitProgress) => void } = {},
): Promise<CommitResult> {
  const owner = encodeURIComponent(config.owner.trim());
  const repo = encodeURIComponent(config.repo.trim());
  const branch = encodeBranch(config.branch.trim() || 'main');
  const repoPath = `/repos/${owner}/${repo}`;
  const deletes = options.deletes || [];
  const total = files.length;

  options.onProgress?.({ stage: 'preparing', done: 0, total });

  const ref = await api<GitRef>(`${repoPath}/git/ref/heads/${branch}`, token, {}, 'commit');
  const head = await api<GitCommit>(`${repoPath}/git/commits/${ref.object.sha}`, token, {}, 'commit');

  const blobShas: Array<{ path: string; sha: string }> = new Array(files.length);
  let nextIndex = 0;
  let done = 0;

  const worker = async (): Promise<void> => {
    while (nextIndex < files.length) {
      const index = nextIndex;
      nextIndex += 1;
      const file = files[index];
      const blob = await api<GitBlob>(
        `${repoPath}/git/blobs`,
        token,
        {
          method: 'POST',
          body: JSON.stringify({ content: bytesToBase64(file.bytes), encoding: 'base64' }),
        },
        'commit',
      );
      blobShas[index] = { path: file.path, sha: blob.sha };
      done += 1;
      options.onProgress?.({ stage: 'uploading', done, total });
    }
  };

  await Promise.all([worker(), worker(), worker()]);

  options.onProgress?.({ stage: 'finalizing', done: total, total });

  const entries: Array<{
    path: string;
    mode: '100644';
    type: 'blob';
    sha: string | null;
  }> = blobShas.map((blob) => ({
    path: blob.path,
    mode: '100644',
    type: 'blob',
    sha: blob.sha,
  }));

  for (const path of deletes) {
    if (!entries.some((entry) => entry.path === path)) {
      entries.push({ path, mode: '100644', type: 'blob', sha: null });
    }
  }

  const tree = await api<GitTree>(
    `${repoPath}/git/trees`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ base_tree: head.tree.sha, tree: entries }),
    },
    'commit',
  );

  const commit = await api<GitCommit>(
    `${repoPath}/git/commits`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ message, tree: tree.sha, parents: [ref.object.sha] }),
    },
    'commit',
  );

  try {
    await api(
      `${repoPath}/git/refs/heads/${branch}`,
      token,
      {
        method: 'PATCH',
        body: JSON.stringify({ sha: commit.sha, force: false }),
      },
      'commit',
    );
  } catch (error) {
    if (error instanceof GitHubError && (error.status === 422 || error.status === 409)) {
      throw new GitHubError(
        'The repository changed while you were publishing, so nothing was saved. Reload and try again.',
        409,
      );
    }
    throw error;
  }

  return {
    commitSha: commit.sha,
    commitUrl: commit.html_url || `https://github.com/${config.owner}/${config.repo}/commit/${commit.sha}`,
  };
}
