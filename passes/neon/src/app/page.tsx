import { getEnvScope } from '@/lib/ai/config';
import { getRepository } from '@/lib/db';
import { MarketLedgerApp } from '@/components/workspace/market-ledger-app';

export const dynamic = 'force-dynamic';

const VALID_TABS = new Set([
  'theater',
  'results',
  'transcripts',
  'workbench',
  'about',
]);

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ run?: string; tab?: string; compare?: string }>;
}) {
  const params = await searchParams;
  const repo = getRepository();
  const envScope = getEnvScope();

  const [versions, runs] = await Promise.all([
    repo.listInstructionVersions(),
    repo.listRuns(envScope),
  ]);

  const requestedRunId = params.run || runs[0]?.id || null;
  const initialDetail = requestedRunId
    ? await repo.getRunDetail(requestedRunId)
    : null;

  const initialTab = (
    params.tab && VALID_TABS.has(params.tab) ? params.tab : 'theater'
  ) as 'theater' | 'results' | 'transcripts' | 'workbench' | 'about';

  return (
    <MarketLedgerApp
      initialRuns={runs}
      initialVersions={versions}
      initialDetail={initialDetail}
      initialTab={initialTab}
      initialCompare={params.compare ?? null}
    />
  );
}
