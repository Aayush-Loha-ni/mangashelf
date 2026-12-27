import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { RepoConfig } from '../types';
import { fetchViewerLogin, verifyRepo, type VerifiedRepo } from '../lib/github';

const REPO_KEY = 'panel:repo-config';
const TOKEN_KEY = 'panel:github-token';
const PUBLISHER_KEY = 'panel:publisher';

interface GitHubContextValue {
  config: RepoConfig;
  token: string | null;
  isConnected: boolean;
  /** GitHub login of the connected account. New works are published under it. */
  publisher: string | null;
  resolvePublisher: () => Promise<string>;
  repoUrl: string;
  actionsUrl: string;
  connect: (input: RepoConfig & { token: string }) => Promise<VerifiedRepo>;
  disconnect: () => void;
}

const GitHubContext = createContext<GitHubContextValue | null>(null);

function cleanConfig(value: Partial<RepoConfig> | null | undefined): RepoConfig | null {
  if (!value) return null;
  const owner = typeof value.owner === 'string' ? value.owner.trim() : '';
  const repo = typeof value.repo === 'string' ? value.repo.trim() : '';
  const branch = typeof value.branch === 'string' && value.branch.trim() ? value.branch.trim() : 'main';
  if (!owner || !repo) return null;
  return { owner, repo, branch };
}

function defaultConfig(): RepoConfig {
  try {
    const stored = cleanConfig(JSON.parse(localStorage.getItem(REPO_KEY) || 'null') as Partial<RepoConfig> | null);
    if (stored) return stored;
  } catch {
    // Fall through to environment and URL detection.
  }

  const envOwner = (import.meta.env.VITE_GITHUB_OWNER || '').trim();
  const envRepo = (import.meta.env.VITE_GITHUB_REPO || '').trim();
  const envBranch = (import.meta.env.VITE_GITHUB_BRANCH || '').trim() || 'main';
  if (envOwner && envRepo) return { owner: envOwner, repo: envRepo, branch: envBranch };

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.endsWith('.github.io')) {
      const owner = host.split('.')[0];
      const firstPath = window.location.pathname.split('/').filter(Boolean)[0];
      return { owner, repo: firstPath || `${owner}.github.io`, branch: 'main' };
    }
  }
  return { owner: '', repo: '', branch: 'main' };
}

function savedToken(): string | null {
  try {
    const existing = sessionStorage.getItem(TOKEN_KEY);
    return existing && existing.trim() ? existing : null;
  } catch {
    return null;
  }
}

function savedPublisher(): string | null {
  try {
    const existing = localStorage.getItem(PUBLISHER_KEY);
    return existing && existing.trim() ? existing.trim() : null;
  } catch {
    return null;
  }
}

function storePublisher(login: string | null) {
  try {
    if (login) localStorage.setItem(PUBLISHER_KEY, login);
    else localStorage.removeItem(PUBLISHER_KEY);
  } catch {
    // Private browsing can block storage; the username still works for this page.
  }
}

export function GitHubProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<RepoConfig>(defaultConfig);
  const [token, setToken] = useState<string | null>(savedToken);
  const [publisher, setPublisher] = useState<string | null>(savedPublisher);

  const connect = useCallback(async (input: RepoConfig & { token: string }): Promise<VerifiedRepo> => {
    const nextConfig: RepoConfig = {
      owner: input.owner.trim(),
      repo: input.repo.trim(),
      branch: input.branch.trim() || 'main',
    };
    const nextToken = input.token.trim();
    const verified = await verifyRepo(nextConfig, nextToken);

    try {
      localStorage.setItem(REPO_KEY, JSON.stringify(nextConfig));
      // The token lives only for this browser tab, never in localStorage or the repo.
      sessionStorage.setItem(TOKEN_KEY, nextToken);
    } catch {
      // Private browsing can block storage; the connection still works for this page.
    }
    setPublisher(verified.login);
    storePublisher(verified.login);
    setConfig(nextConfig);
    setToken(nextToken);
    return verified;
  }, []);

  const disconnect = useCallback(() => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore storage errors.
    }
    setToken(null);
    setPublisher(null);
    storePublisher(null);
  }, []);

  const resolvePublisher = useCallback(async (): Promise<string> => {
    if (publisher) return publisher;
    if (!token) throw new Error('Connect GitHub before publishing.');
    const login = await fetchViewerLogin(token);
    setPublisher(login);
    storePublisher(login);
    return login;
  }, [publisher, token]);

  const isConnected = Boolean(token && config.owner && config.repo);
  const repoUrl = `https://github.com/${config.owner}/${config.repo}`;
  const actionsUrl = `${repoUrl}/actions`;

  const value = useMemo<GitHubContextValue>(
    () => ({
      config,
      token,
      isConnected,
      publisher,
      resolvePublisher,
      repoUrl,
      actionsUrl,
      connect,
      disconnect,
    }),
    [config, token, isConnected, publisher, resolvePublisher, repoUrl, actionsUrl, connect, disconnect],
  );

  return <GitHubContext.Provider value={value}>{children}</GitHubContext.Provider>;
}

export function useGitHub(): GitHubContextValue {
  const value = useContext(GitHubContext);
  if (!value) throw new Error('useGitHub must be used inside GitHubProvider.');
  return value;
}
