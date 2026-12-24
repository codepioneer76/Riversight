import WorkspaceShell from '@/workspace/WorkspaceShell';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
